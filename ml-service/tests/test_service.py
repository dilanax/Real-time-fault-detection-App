import json
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient
from openpyxl import Workbook

import app as service
import data_store
from import_workbook import convert_workbook
from ml_pipeline import FEATURE_COLUMNS, load_training_data, train_and_evaluate


@pytest.fixture
def imported_workbook(tmp_path: Path) -> Path:
    workbook_path = tmp_path / "source.xlsx"
    workbook = Workbook()
    vehicles = workbook.active
    vehicles.title = "Vehicle List"
    vehicles.append(["Vehicle Brand", "Vehicle Model"])
    vehicles.append(["TOYOTA", "CHR"])
    vehicles.append(["HONDA", "Civic"])

    vehicle_dtcs = workbook.create_sheet("Vehicle DTC Database")
    vehicle_dtcs.append(
        [
            "Vehicle Brand",
            "Vehicle Model",
            "Sensor",
            "DTC Code",
            "Fault Description",
            "Possible Causes",
            "Recommended Actions",
        ]
    )
    for brand, model in [("TOYOTA", "CHR"), ("HONDA", "Civic")]:
        vehicle_dtcs.append(
            [
                brand,
                model,
                "TPS",
                "P0120",
                "TPS circuit malfunction",
                "1. Sensor failure\n2. Damaged wiring",
                "1. Scan DTCs\n2. Inspect connector",
            ]
        )

    original_dtcs = workbook.create_sheet("Original DTC Database")
    original_dtcs.append(
        ["Sensor", "DTC Code", "Fault Description", "Possible Causes", "Recommended Actions"]
    )
    original_dtcs.append(
        [
            "TPS",
            "P0120",
            "TPS circuit malfunction",
            "1. Sensor failure\n2. Damaged wiring",
            "1. Scan DTCs\n2. Inspect connector",
        ]
    )
    workbook.save(workbook_path)
    return workbook_path


@pytest.fixture
def client(tmp_path: Path, imported_workbook: Path, monkeypatch: pytest.MonkeyPatch):
    convert_workbook(imported_workbook, tmp_path / "import")
    database_path = tmp_path / "import" / "vehicle_dtc.sqlite3"
    monkeypatch.setattr(data_store, "DATABASE_PATH", database_path)
    monkeypatch.setattr(service, "DATABASE_PATH", database_path)
    monkeypatch.setattr(service, "MODEL_PATH", tmp_path / "missing-model.joblib")
    with TestClient(service.app) as test_client:
        yield test_client


def test_workbook_import_builds_catalog_json_and_sqlite(
    tmp_path: Path, imported_workbook: Path
) -> None:
    output_dir = tmp_path / "imported"
    summary = convert_workbook(imported_workbook, output_dir)

    assert summary == {"vehicles": 2, "vehicle_dtc_records": 2}
    assert (output_dir / "vehicle_dtc.sqlite3").is_file()
    dtc_rows = json.loads((output_dir / "dtc_records.json").read_text(encoding="utf-8"))
    assert len(dtc_rows) == 2
    assert dtc_rows[0]["possible_causes"] == ["Sensor failure", "Damaged wiring"]


def test_catalog_endpoints_return_imported_data(client: TestClient) -> None:
    vehicles = client.get("/v1/vehicles")
    dtc = client.get("/v1/dtc/p0120?brand=toyota&model=chr")

    assert vehicles.status_code == 200
    assert {"brand": "TOYOTA", "models": ["CHR"]} in vehicles.json()
    assert dtc.status_code == 200
    assert dtc.json()["possible_causes"] == ["Sensor failure", "Damaged wiring"]
    assert client.get("/v1/dtc/P0120?brand=TOYOTA&model=Prius").status_code == 404


def test_prediction_uses_observed_dtc_without_claiming_model_result(
    client: TestClient,
) -> None:
    response = client.post(
        "/v1/predict",
        json={
            "vehicle": {"brand": "TOYOTA", "model": "CHR"},
            "timestamp": "2026-01-01T12:00:00Z",
            "readings": {"rpm": 1500},
            "obd_dtcs": ["p0120"],
        },
    )

    assert response.status_code == 200
    assert response.json()["model_version"] == "dtc-lookup"
    assert response.json()["fault"]["description"] == "TPS circuit malfunction"


def test_sensor_prediction_is_unavailable_without_trained_model(client: TestClient) -> None:
    response = client.post(
        "/v1/predict",
        json={
            "vehicle": {"brand": "TOYOTA", "model": "CHR"},
            "timestamp": "2026-01-01T12:00:00Z",
            "readings": {"rpm": 1500},
        },
    )

    assert response.status_code == 503
    assert "No trained sensor model" in response.json()["detail"]


def test_prediction_requires_a_sensor_reading_or_dtc(client: TestClient) -> None:
    response = client.post(
        "/v1/predict",
        json={
            "vehicle": {"brand": "TOYOTA", "model": "CHR"},
            "timestamp": "2026-01-01T12:00:00Z",
            "readings": {},
        },
    )

    assert response.status_code == 422


def test_training_pipeline_evaluates_and_persists_model(tmp_path: Path) -> None:
    rows = []
    for label, base_rpm in [("normal", 1200), ("P0120", 3500)]:
        for index in range(20):
            rows.append(
                {
                    **{feature: float(index + 1) for feature in FEATURE_COLUMNS},
                    "rpm": float(base_rpm + index),
                    "label": label,
                }
            )
    csv_path = tmp_path / "labelled.csv"
    pd.DataFrame(rows).to_csv(csv_path, index=False)
    model_path = tmp_path / "models" / "fault_rf.joblib"
    metrics_path = tmp_path / "models" / "evaluation.json"

    metrics = train_and_evaluate(csv_path, model_path, metrics_path)

    assert model_path.is_file()
    assert metrics_path.is_file()
    assert metrics["samples"] == 40
    assert set(metrics["classification_report"]) >= {"normal", "P0120", "accuracy"}


def test_loaded_model_serves_sensor_prediction(
    tmp_path: Path,
    imported_workbook: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    convert_workbook(imported_workbook, tmp_path / "import")
    database_path = tmp_path / "import" / "vehicle_dtc.sqlite3"
    monkeypatch.setattr(data_store, "DATABASE_PATH", database_path)
    monkeypatch.setattr(service, "DATABASE_PATH", database_path)

    rows = []
    for label, base_rpm in [("normal", 1200), ("P0120", 3500)]:
        for index in range(20):
            rows.append(
                {
                    "rpm": float(base_rpm + index),
                    "speed": float(40 + index),
                    "ect": float(80 + index),
                    "iat": float(20 + index),
                    "tps": float(10 + index),
                    "maf": float(5 + index),
                    "map": float(30 + index),
                    "o2": float(0.5 + index / 100),
                    "label": label,
                }
            )
    csv_path = tmp_path / "labelled.csv"
    pd.DataFrame(rows).to_csv(csv_path, index=False)
    model_path = tmp_path / "fault_rf.joblib"
    train_and_evaluate(csv_path, model_path, tmp_path / "evaluation.json")
    monkeypatch.setattr(service, "MODEL_PATH", model_path)

    with TestClient(service.app) as test_client:
        response = test_client.post(
            "/v1/predict",
            json={
                "vehicle": {"brand": "TOYOTA", "model": "CHR"},
                "timestamp": "2026-01-01T12:00:00Z",
                "readings": {
                    "rpm": 3510,
                    "speed": 50,
                    "ect": 90,
                    "iat": 30,
                    "tps": 20,
                    "maf": 15,
                    "map": 40,
                    "o2": 0.6,
                },
            },
        )

    assert response.status_code == 200
    assert response.json()["status"] == "fault"
    assert response.json()["model_version"] == "rf-1.0.0"
    assert response.json()["fault"]["dtc"] == "P0120"


def test_training_rejects_sensor_only_workbook_data(tmp_path: Path) -> None:
    csv_path = tmp_path / "unlabelled.csv"
    pd.DataFrame([{feature: 1 for feature in FEATURE_COLUMNS}]).to_csv(csv_path, index=False)

    with pytest.raises(ValueError, match="missing columns: label"):
        load_training_data(csv_path)
