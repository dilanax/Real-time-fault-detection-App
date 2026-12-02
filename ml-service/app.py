from fastapi import FastAPI
from pydantic import BaseModel
from typing import List, Optional

app = FastAPI(title="AutoDiagnose ML API", version="0.1.0")


class Vehicle(BaseModel):
    brand: str
    model: str


class Readings(BaseModel):
    rpm: Optional[float] = None
    speed: Optional[float] = None
    ect: Optional[float] = None
    iat: Optional[float] = None
    tps: Optional[float] = None
    maf: Optional[float] = None
    map: Optional[float] = None
    o2: Optional[float] = None


class PredictRequest(BaseModel):
    vehicle: Vehicle
    timestamp: str
    readings: Readings
    obd_dtcs: List[str] = []


@app.get("/v1/health")
def health():
    return {"status": "ok", "model_version": "rf-0.1.0"}


@app.get("/v1/vehicles")
def get_vehicles():
    return [
        {"brand": "TOYOTA", "models": ["Aqua", "Corolla", "Prius"]},
        {"brand": "HONDA", "models": ["Civic", "Fit", "Vezel"]},
    ]


@app.post("/v1/predict")
def predict(req: PredictRequest):
    if req.obd_dtcs or (req.readings.ect is not None and req.readings.ect > 105):
        dtc = req.obd_dtcs[0] if req.obd_dtcs else "P0117"
        return {
            "status": "fault",
            "confidence": 0.91,
            "model_version": "rf-0.1.0",
            "fault": {
                "sensor": "ECT" if dtc == "P0117" else "MAF",
                "dtc": dtc,
                "description": "ECT circuit low input" if dtc == "P0117" else "MAF Sensor Circuit Range/Performance",
                "possible_causes": ["Signal short to ground", "Failed sensor"],
                "recommended_actions": ["Read live temperature", "Inspect connector"],
            },
        }
    return {"status": "normal", "confidence": 0.96, "model_version": "rf-0.1.0", "fault": None}
