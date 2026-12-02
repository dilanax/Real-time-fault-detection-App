from __future__ import annotations

import os
import re
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Annotated, Any

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from data_store import (
    DATABASE_PATH,
    get_dtc,
    get_dtc_codes,
    get_vehicle_catalog,
)
from ml_pipeline import FEATURE_COLUMNS


MODEL_PATH = Path(
    os.getenv("AUTODIAGNOSE_MODEL_PATH", str(Path(__file__).parent / "models" / "fault_rf.joblib"))
)
DTC_PATTERN = re.compile(r"^[PBCU][0-3][0-9A-F]{3}$")


class Vehicle(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    brand: str = Field(min_length=1, max_length=80)
    model: str = Field(min_length=1, max_length=100)


class Readings(BaseModel):
    model_config = ConfigDict(extra="forbid")

    rpm: float | None = Field(default=None, ge=0, le=20000, allow_inf_nan=False)
    speed: float | None = Field(default=None, ge=0, le=400, allow_inf_nan=False)
    ect: float | None = Field(default=None, ge=-50, le=250, allow_inf_nan=False)
    iat: float | None = Field(default=None, ge=-50, le=150, allow_inf_nan=False)
    tps: float | None = Field(default=None, ge=0, le=100, allow_inf_nan=False)
    maf: float | None = Field(default=None, ge=0, le=2000, allow_inf_nan=False)
    map: float | None = Field(default=None, ge=0, le=500, allow_inf_nan=False)
    o2: float | None = Field(default=None, ge=0, le=5, allow_inf_nan=False)


class PredictRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    vehicle: Vehicle
    timestamp: datetime
    readings: Readings
    obd_dtcs: list[str] = Field(default_factory=list, max_length=32)

    @field_validator("obd_dtcs")
    @classmethod
    def normalize_codes(cls, codes: list[str]) -> list[str]:
        normalized = [code.strip().upper() for code in codes]
        if any(not DTC_PATTERN.fullmatch(code) for code in normalized):
            raise ValueError("Each DTC must be a five-character OBD-II code")
        return list(dict.fromkeys(normalized))

    @model_validator(mode="after")
    def require_signal(self) -> PredictRequest:
        if not self.obd_dtcs and all(
            getattr(self.readings, feature) is None for feature in FEATURE_COLUMNS
        ):
            raise ValueError("Provide at least one sensor reading or an OBD-II DTC")
        return self


@asynccontextmanager
async def lifespan(application: FastAPI):
    if MODEL_PATH.is_file():
        bundle = joblib.load(MODEL_PATH)
        if not isinstance(bundle, dict) or not {"pipeline", "model_version"} <= bundle.keys():
            raise RuntimeError(f"Model artifact has an invalid format: {MODEL_PATH}")
        application.state.model_bundle = bundle
    else:
        application.state.model_bundle = None
    yield


app = FastAPI(
    title="AutoDiagnose ML API",
    version="1.0.0",
    description="Vehicle catalog, DTC lookup, and sensor-fault prediction service.",
    lifespan=lifespan,
)
cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "AUTODIAGNOSE_CORS_ORIGINS",
        "http://localhost:8081,http://127.0.0.1:8081",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


def _read_codes_or_503(brand: str | None, model: str | None):
    try:
        return get_dtc_codes(brand=brand, model=model)
    except FileNotFoundError as error:
        raise HTTPException(
            status_code=503,
            detail="DTC catalog is not imported. Run import_workbook.py with the supplied workbook.",
        ) from error


def _read_dtc_or_503(code: str, brand: str | None, model: str | None):
    try:
        return get_dtc(code=code, brand=brand, model=model)
    except FileNotFoundError as error:
        raise HTTPException(
            status_code=503,
            detail="DTC catalog is not imported. Run import_workbook.py with the supplied workbook.",
        ) from error


def _fault_from_dtc(code: str, record: dict[str, Any] | None) -> dict[str, Any]:
    if record is None:
        return {
            "sensor": "UNKNOWN",
            "dtc": code,
            "description": f"Stored OBD-II fault code {code}; no matching catalog entry was found.",
            "possible_causes": ["Vehicle-specific diagnostic information is unavailable."],
            "recommended_actions": ["Consult the vehicle service manual or a qualified technician."],
        }
    return {
        "sensor": record["sensor"],
        "dtc": record["code"],
        "description": record["description"],
        "possible_causes": record["possible_causes"],
        "recommended_actions": record["recommended_actions"],
    }


@app.get("/v1/health")
def health(request: Request):
    model_ready = request.app.state.model_bundle is not None
    catalog_ready = DATABASE_PATH.is_file()
    return {
        "status": "ok" if model_ready and catalog_ready else "degraded",
        "model_ready": model_ready,
        "catalog_ready": catalog_ready,
        "model_version": (
            request.app.state.model_bundle["model_version"] if model_ready else None
        ),
    }


@app.get("/v1/vehicles")
def vehicles():
    try:
        return get_vehicle_catalog()
    except FileNotFoundError as error:
        raise HTTPException(
            status_code=503,
            detail="DTC catalog is not imported. Run import_workbook.py with the supplied workbook.",
        ) from error


@app.get("/v1/dtc")
def dtc_codes(
    brand: Annotated[str | None, Query(min_length=1, max_length=80)] = None,
    model: Annotated[str | None, Query(min_length=1, max_length=100)] = None,
):
    if model and not brand:
        raise HTTPException(status_code=422, detail="brand is required when filtering by model")
    return _read_codes_or_503(brand, model)


@app.get("/v1/dtc/{code}")
def dtc_details(
    code: str,
    brand: Annotated[str | None, Query(min_length=1, max_length=80)] = None,
    model: Annotated[str | None, Query(min_length=1, max_length=100)] = None,
):
    if model and not brand:
        raise HTTPException(status_code=422, detail="brand is required when filtering by model")
    record = _read_dtc_or_503(code, brand, model)
    if record is None:
        raise HTTPException(status_code=404, detail=f"DTC {code.upper()} not found")
    return record


@app.post("/v1/predict")
def predict(payload: PredictRequest, request: Request):
    if payload.obd_dtcs:
        code = payload.obd_dtcs[0]
        record = _read_dtc_or_503(code, payload.vehicle.brand, payload.vehicle.model)
        return {
            "status": "fault",
            "confidence": 1.0,
            "model_version": "dtc-lookup",
            "fault": _fault_from_dtc(code, record),
        }

    bundle = request.app.state.model_bundle
    if bundle is None:
        raise HTTPException(
            status_code=503,
            detail="No trained sensor model is available. Train one using labelled sensor readings.",
        )

    readings = payload.readings.model_dump()
    model_input = pd.DataFrame(
        [{feature: readings[feature] for feature in FEATURE_COLUMNS}],
        columns=FEATURE_COLUMNS,
    )
    pipeline = bundle["pipeline"]
    predicted_label = str(pipeline.predict(model_input)[0])
    probabilities = pipeline.predict_proba(model_input)[0]
    classes = list(pipeline.classes_)
    confidence = float(probabilities[classes.index(predicted_label)])

    if predicted_label.lower() == "normal":
        return {
            "status": "normal",
            "confidence": confidence,
            "model_version": bundle["model_version"],
            "fault": None,
        }

    code = predicted_label.upper()
    record = _read_dtc_or_503(code, payload.vehicle.brand, payload.vehicle.model)
    return {
        "status": "fault",
        "confidence": confidence,
        "model_version": bundle["model_version"],
        "fault": _fault_from_dtc(code, record),
    }
