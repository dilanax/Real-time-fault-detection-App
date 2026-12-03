# FastAPI and ML service

## Setup

From `ml-service`, install the production dependencies:

```powershell
python -m pip install -r requirements.txt
```

Import the supplied `Engine_Sensor_Vehicles_Expanded.xlsx` workbook:

```powershell
python import_workbook.py "C:\path\to\Engine_Sensor_Vehicles_Expanded.xlsx"
```

The importer validates all three workbook sheets and writes `data\vehicles.json`, `data\dtc_records.json`, and `data\vehicle_dtc.sqlite3`. The Excel workbook itself is not needed at runtime. The generated catalog in this repository contains 28 vehicles and 728 vehicle/DTC records.

Start the API:

```powershell
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

Set `EXPO_PUBLIC_ML_API_URL` in the mobile app to a host reachable from the device. `localhost` on a physical phone refers to the phone, not the development computer.

## API

- `GET /v1/health` reports whether the catalog and trained model are loaded.
- `GET /v1/vehicles` returns brands and their supported models.
- `GET /v1/dtc` lists unique DTC entries; optional `brand` and `model` filters scope the lookup.
- `GET /v1/dtc/{code}` returns the DTC details; optional `brand` and `model` filters validate vehicle coverage.
- `POST /v1/predict` accepts the same `vehicle`, `timestamp`, `readings`, and `obd_dtcs` shape as the mobile client.

An observed DTC is resolved directly against the catalog and returned with `model_version: "dtc-lookup"`; that does not imply a trained classifier diagnosed its cause. Without an observed DTC, the service requires a trained model and returns `503` if one is not available. Input readings are range-checked and the request must include at least one reading or DTC.

## Labelled sensor data and model training

The workbook contains no sensor samples or classification labels. Do not train or report evaluation metrics using its lookup rows. Obtain real labelled OBD sessions (one sample per row) with these columns:

```text
rpm,speed,ect,iat,tps,maf,map,o2,label
```

The `label` must be `normal` or an OBD-II DTC code such as `P0120`. Missing sensor values are median-imputed by the training pipeline; each sample must have at least one numeric sensor value. Every class needs at least two samples, and the data must be large enough for a stratified train/test split.

Install test dependencies and train/evaluate:

```powershell
python -m pip install -r requirements-dev.txt
python train_model.py --data "C:\path\to\labelled_sessions.csv"
```

The CLI writes `models\fault_rf.joblib` and `models\evaluation.json`. The evaluation report is measured on a stratified holdout set; it is not produced by or inferred from the DTC workbook. Models are intentionally excluded from source control. Configure `AUTODIAGNOSE_MODEL_PATH` to load a separately managed model artifact.

## Container

Build and run from the `ml-service` directory after importing the workbook and training a model:

```powershell
docker build -t autodiagnose-ml .
docker run --rm -p 8000:8000 -v "${PWD}\models:/app/models" autodiagnose-ml
```

For deployments, configure an allowed web origin with `AUTODIAGNOSE_CORS_ORIGINS` (comma-separated), persist the model artifact, and provide health monitoring. This repository includes a container definition but no cloud-specific deployment, credentials, or platform configuration.

## Tests

```powershell
python -m pip install -r requirements-dev.txt
python -m pytest
```
