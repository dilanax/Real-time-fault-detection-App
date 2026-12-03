# Real-time-fault-detection-App

AutoDiagnose consists of three services:
- `backend`: Node.js + Express + TypeScript API backed by PostgreSQL (`PORT=4000`)
- `ml-service`: Python FastAPI service for vehicle/DTC catalog lookup and sensor-fault ML inference (`PORT=8000`)
- `mobile`: Expo / React Native client (`autodiagnose-mobile`)

---

## Quick Start

### 1. Backend API (`backend`)

1. Install dependencies:

   ```powershell
   cd backend
   npm ci
   ```

2. Configure `backend\.env` (copied from `backend\.env.example`) with your PostgreSQL credentials (`DATABASE_URL`) and a strong `JWT_SECRET`.
3. Ensure PostgreSQL is running and the `autodiagnose` database exists, then apply the schema and seed the knowledge base:

   ```powershell
   npm run db:init
   ```

4. Run the API server (development or production build):

   ```powershell
   npm run dev
   # or:
   npm run build
   npm start
   ```

   Verify with `GET http://localhost:4000/health`.

---

### 2. FastAPI and ML service (`ml-service`)

The Python service is in [`ml-service`](./ml-service/README.md). It serves the vehicle/DTC catalog, handles observed OBD-II codes, and loads a Random Forest only after it has been trained with labelled sensor samples.

The supplied Excel workbook is lookup data (28 vehicles and 728 vehicle/DTC rows); it does not contain labelled sensor readings. Therefore, the DTC endpoints work immediately from the imported workbook, but sensor-only ML predictions remain unavailable until a suitable labelled dataset is provided. The API returns `503` rather than claiming a fabricated prediction, and the mobile client's offline response reports an unknown result when it has no DTC to interpret.

1. Create and populate the virtual environment:

   ```powershell
   cd ml-service
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
   ```

2. Start the API server (the repository already includes the imported catalog in `ml-service\data\`):

   ```powershell
   .\.venv\Scripts\uvicorn.exe app:app --reload --host 0.0.0.0 --port 8000
   ```

   Verify with `GET http://localhost:8000/v1/health` and run tests with `.\.venv\Scripts\python.exe -m pytest`.

---

### 3. Mobile Client (`mobile`)

1. Install dependencies (if not already installed) and verify TypeScript:

   ```powershell
   cd mobile
   npm install
   npm run typecheck
   ```

2. Configure `mobile\.env` (copied from `mobile\.env.example`):
   - `EXPO_PUBLIC_API_URL=http://localhost:4000/api`
   - `EXPO_PUBLIC_ML_API_URL=http://localhost:8000`
   - `EXPO_PUBLIC_DEMO_MODE=false`

   > When running on a physical Android/iOS device instead of localhost web/emulator, replace `localhost` with your development machine's LAN IP. Classic ELM327 Bluetooth (`react-native-bluetooth-classic`) requires an Android Development Build (`npx expo run:android`).

3. Start Expo:

   ```powershell
   npx expo start
   ```
