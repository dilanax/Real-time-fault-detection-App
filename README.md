# Real-time-fault-detection-App

## Developer B: FastAPI and ML service

The Python service is in [`ml-service`](./ml-service/README.md). It serves the vehicle/DTC catalog, handles observed OBD-II codes, and loads a Random Forest only after it has been trained with labelled sensor samples.

The supplied Excel workbook is lookup data (28 vehicles and 728 vehicle/DTC rows); it does not contain labelled sensor readings. Therefore, the DTC endpoints work immediately from the imported workbook, but sensor-only ML predictions remain unavailable until a suitable labelled dataset is provided. The API returns `503` rather than claiming a fabricated prediction, and the mobile client's offline response reports an unknown result when it has no DTC to interpret.