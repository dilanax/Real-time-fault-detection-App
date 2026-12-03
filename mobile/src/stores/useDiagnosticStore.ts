import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import dtcDatabase from '../../assets/dtc.json';
import {
  checkBackendHealth,
  DtcKnowledgeItem,
  fetchAllDtcsFromDb,
  fetchPublicHistoryFromDb,
  fetchVehiclesFromDb,
  resolveScanInDb,
  savePublicScanToDb,
} from '@/api/backendClient';
import {
  fetchDtcCatalogFromMl,
  fetchMlHealth,
  fetchVehiclesFromMl,
  MlHealthResponse,
  PredictResponse,
  resolveAllDtcs,
} from '@/api/predictClient';
import {
  getServerConfig,
  loadServerConfig,
  saveServerConfig,
} from '@/config/serverConfig';
import { BluetoothDeviceInfo, elm327Bluetooth } from '@/obd/bluetoothService';
import {
  evaluateSensorStatus,
  ObdReadings,
  SENSOR_CATALOG,
  SensorKey,
} from '@/obd/pidParser';
import { sendFaultNotification } from '@/services/notificationService';
import {
  ConnectionMode,
  ConnectionState,
  DiagnosticTroubleCode,
  PairedAdapterInfo,
  ScanHistoryItem,
  SensorReading,
  SeverityLevel,
  VehicleCatalogEntry,
  VehicleInfo,
} from '@/types/diagnostic';

const HISTORY_STORAGE_KEY = '@autodiagnose/scan_history';
const VEHICLE_STORAGE_KEY = '@autodiagnose/selected_vehicle';

const DEFAULT_VEHICLE_CATALOG: VehicleCatalogEntry[] = [
  { brand: 'SUZUKI', model: 'Wagon R' },
  { brand: 'SUZUKI', model: 'Swift' },
  { brand: 'SUZUKI', model: 'Every' },
  { brand: 'SUZUKI', model: 'Celerio' },
  { brand: 'SUZUKI', model: 'Hustler' },
  { brand: 'SUZUKI', model: 'Spacia' },
  { brand: 'TOYOTA', model: 'CHR' },
  { brand: 'TOYOTA', model: 'Axio' },
  { brand: 'TOYOTA', model: 'Prius' },
  { brand: 'TOYOTA', model: 'Vitz' },
  { brand: 'TOYOTA', model: 'Aqua' },
  { brand: 'TOYOTA', model: 'Premio' },
  { brand: 'TOYOTA', model: 'Harrier' },
  { brand: 'TOYOTA', model: 'Raize' },
  { brand: 'TOYOTA', model: 'Passo' },
  { brand: 'HONDA', model: 'Vezel' },
  { brand: 'HONDA', model: 'Insight' },
  { brand: 'HONDA', model: 'Insight GP1' },
  { brand: 'HONDA', model: 'Insight GP2' },
  { brand: 'HONDA', model: 'Insight GP3' },
  { brand: 'HONDA', model: 'Insight GP4' },
  { brand: 'HONDA', model: 'Insight GP5' },
  { brand: 'HONDA', model: 'Civic' },
  { brand: 'HONDA', model: 'CR-V' },
  { brand: 'NISSAN', model: 'Bluebird' },
  { brand: 'NISSAN', model: 'X-Trail' },
  { brand: 'MITSUBISHI', model: 'Outlander' },
  { brand: 'MICRO', model: 'MG' },
];

const INITIAL_SENSORS: SensorReading[] = SENSOR_CATALOG.map((meta) => ({
  ...meta,
  value: null,
  status: 'unavailable',
  history: [],
}));

const SENSOR_SYMPTOMS: Record<string, string[]> = {
  MAF: ['Reduced engine power', 'Rough or unstable idle', 'Higher fuel consumption', 'Check Engine Light (MIL) ON'],
  ECT: ['Inaccurate temperature gauge', 'Cooling fan runs continuously or fails to start', 'Hard cold starts or poor fuel economy', 'Check Engine Light (MIL) ON'],
  TPS: ['Delayed or erratic throttle response', 'Surging or stalling at idle', 'Poor acceleration', 'Check Engine Light (MIL) ON'],
  MAP: ['Rough idle or hesitation', 'Black smoke or rich fuel smell', 'Loss of manifold vacuum response', 'Check Engine Light (MIL) ON'],
  O2: ['Increased fuel consumption', 'Failed emissions / exhaust odor', 'Sluggish throttle response', 'Check Engine Light (MIL) ON'],
  UNKNOWN: ['Check Engine Light (MIL) ON', 'Possible drivability change'],
};

const SYSTEM_NAMES: Record<string, string> = {
  MAF: 'Air Intake & Fuel Metering',
  ECT: 'Engine Cooling System',
  TPS: 'Throttle & Air Control',
  MAP: 'Intake Manifold & Pressure',
  O2: 'Exhaust & Oxygen Sensing',
  UNKNOWN: 'Powertrain / ECU',
};

function inferSeverity(code: string, sensor: string, readings: ObdReadings): SeverityLevel {
  if (sensor === 'ECT' && readings.ect !== null && readings.ect >= 110) return 'critical';
  if (sensor === 'MAF' || code === 'P0118' || code === 'P0120' || code === 'P0130') return 'critical';
  return 'warning';
}

function calculateHealthScore(dtcs: DiagnosticTroubleCode[], sensors: SensorReading[]): number {
  const dtcPenalty = dtcs.reduce((acc, dtc) => {
    if (dtc.severity === 'critical') return acc + 18;
    if (dtc.severity === 'warning') return acc + 8;
    return acc + 2;
  }, 0);
  const sensorPenalty = sensors.reduce((acc, s) => {
    if (s.status === 'critical') return acc + 10;
    if (s.status === 'warning') return acc + 4;
    return acc;
  }, 0);
  return Math.max(0, Math.min(100, 100 - dtcPenalty - sensorPenalty));
}

function buildDtcObject(
  prediction: PredictResponse,
  source: DiagnosticTroubleCode['source'],
  readings: ObdReadings,
  detectedAt: string,
  totalCodes: number
): DiagnosticTroubleCode | null {
  if (prediction.status !== 'fault' || !prediction.fault) return null;
  const f = prediction.fault;
  const sensorKey = f.sensor.toUpperCase();
  const severity = inferSeverity(f.dtc, sensorKey, readings);

  return {
    code: f.dtc,
    title: f.description,
    severity,
    affectedSystem: SYSTEM_NAMES[sensorKey] || `${sensorKey} Sensor System`,
    detectedAt,
    isCombinedFault: totalCodes > 1,
    source: prediction.model_version === 'on-device-sensor-rules' ? 'ml-model' : source,
    driverMeaning: `ECU reported ${f.dtc} (${f.sensor}): ${f.description}. Evaluated via ${prediction.model_version}.`,
    symptoms: SENSOR_SYMPTOMS[sensorKey] || SENSOR_SYMPTOMS.UNKNOWN,
    possibleCauses: f.possible_causes.map((label, idx) => ({
      label,
      confirmed: idx === 0 && prediction.confidence >= 0.9,
    })),
    recommendedActions: f.recommended_actions,
  };
}

async function persistHistoryLocally(history: ScanHistoryItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 30)));
  } catch {
    // Ignore storage error
  }
}

let pollTimer: ReturnType<typeof setInterval> | null = null;
let pollTick = 0;
let pollInFlight = false;
const notifiedCodes = new Set<string>();

interface DiagnosticStore {
  isPolling: boolean;
  isScanning: boolean;
  connectionMode: ConnectionMode;
  connectionState: ConnectionState;
  pairedDevices: BluetoothDeviceInfo[];
  pairedAdapter: PairedAdapterInfo | null;
  vehicle: VehicleInfo;
  vehicleCatalog: VehicleCatalogEntry[];
  dtcCatalog: DtcKnowledgeItem[];
  mlHealth: MlHealthResponse | null;
  backendOnline: boolean;
  apiUrl: string;
  mlApiUrl: string;
  healthScore: number;
  sensors: SensorReading[];
  dtcs: DiagnosticTroubleCode[];
  history: ScanHistoryItem[];
  lastUpdatedAt: string | null;
  lastPredictModel: string | null;
  lastError: string | null;

  initializeApp: () => Promise<void>;
  loadCatalogs: () => Promise<void>;
  loadHistory: () => Promise<void>;
  updateServerUrls: (apiUrl: string, mlApiUrl: string) => Promise<void>;
  setVehicleModel: (brand: string, model: string) => void;
  scanPairedBluetoothDevices: () => Promise<BluetoothDeviceInfo[]>;
  connectBluetoothDevice: (device: BluetoothDeviceInfo) => Promise<void>;
  disconnectAdapter: () => Promise<void>;
  runDiagnosticScan: () => Promise<void>;
  clearDtcWithConfirmation: (code: string) => Promise<void>;
  clearAllDtcs: () => Promise<void>;
}

export const useDiagnosticStore = create<DiagnosticStore>((set, get) => {
  const applyReadingsAndDetect = async (
    readings: ObdReadings,
    codes: string[],
    source: DiagnosticTroubleCode['source'],
    persistHistory: boolean
  ) => {
    const state = get();
    const nowLabel = new Date().toLocaleTimeString();

    const updatedSensors: SensorReading[] = state.sensors.map((sensor) => {
      const val = readings[sensor.id as SensorKey];
      const nextHistory = val !== null ? [...sensor.history.slice(-19), val] : sensor.history;
      return {
        ...sensor,
        value: val,
        status: evaluateSensorStatus(sensor.id as SensorKey, val),
        history: nextHistory,
      };
    });

    const predictions = await resolveAllDtcs(
      { brand: state.vehicle.make, model: state.vehicle.model },
      readings,
      codes
    );

    const detectedAt = new Date().toISOString();
    const resolvedDtcs = predictions
      .map((pred) => buildDtcObject(pred, source, readings, detectedAt, codes.length))
      .filter((d): d is DiagnosticTroubleCode => d !== null);

    const modelVersion = predictions[0]?.model_version || null;
    const healthScore = calculateHealthScore(resolvedDtcs, updatedSensors);

    set({
      sensors: updatedSensors,
      dtcs: resolvedDtcs,
      healthScore,
      lastUpdatedAt: nowLabel,
      lastPredictModel: modelVersion,
      lastError: null,
    });

    const vehicleLabel = `${state.vehicle.year} ${state.vehicle.make} ${state.vehicle.model}`;
    for (const dtc of resolvedDtcs) {
      if (!notifiedCodes.has(dtc.code)) {
        notifiedCodes.add(dtc.code);
        void sendFaultNotification(dtc.code, dtc.title, vehicleLabel);
      }
    }
    if (resolvedDtcs.length === 0) {
      notifiedCodes.clear();
    }

    if (persistHistory) {
      const localEntry: ScanHistoryItem = {
        id: `local-${Date.now()}`,
        vehicle: vehicleLabel,
        vin: state.vehicle.vin,
        healthScore,
        status: resolvedDtcs.length > 0 ? 'open' : 'resolved',
        scannedAt: detectedAt,
        dtcs: resolvedDtcs.map((d) => ({
          code: d.code,
          title: d.title,
          severity: d.severity,
          affectedSystem: d.affectedSystem,
        })),
      };

      const nextLocalHistory = [localEntry, ...state.history].slice(0, 30);
      set({ history: nextLocalHistory });
      void persistHistoryLocally(nextLocalHistory);

      try {
        const saved = await savePublicScanToDb({
          vin: state.vehicle.vin,
          make: state.vehicle.make,
          model: state.vehicle.model,
          year: state.vehicle.year,
          dtcs: resolvedDtcs.map((d) => ({
            code: d.code,
            title: d.title,
            severity: d.severity,
            affectedSystem: d.affectedSystem,
            isCombinedFault: d.isCombinedFault,
          })),
        });
        const syncedHistory = get().history.map((item) =>
          item.id === localEntry.id ? { ...item, id: saved.id } : item
        );
        set({ history: syncedHistory });
        void persistHistoryLocally(syncedHistory);
      } catch {
        // Standalone on-device history remains persisted in AsyncStorage
      }
    }
  };

  const stopPollingLoop = () => {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    pollTick = 0;
    pollInFlight = false;
  };

  const startPollingLoop = () => {
    stopPollingLoop();

    const step = async () => {
      if (pollInFlight || !elm327Bluetooth.isConnected()) return;
      pollInFlight = true;
      try {
        pollTick += 1;
        const readings = await elm327Bluetooth.readSensorReadings();
        const shouldCheckDtcs = pollTick === 1 || pollTick % 4 === 0;
        let codes = get().dtcs.map((d) => d.code);
        let source: DiagnosticTroubleCode['source'] = 'obd-stored';
        if (shouldCheckDtcs) {
          const dtcResult = await elm327Bluetooth.readDtcs();
          codes = dtcResult.combined;
          source =
            dtcResult.stored.length === 0 && dtcResult.pending.length > 0
              ? 'obd-pending'
              : 'obd-stored';
        }
        await applyReadingsAndDetect(readings, codes, source, pollTick === 1);
      } catch (err: any) {
        set({ lastError: err?.message || 'Real-time polling error' });
      } finally {
        pollInFlight = false;
      }
    };

    void step();
    pollTimer = setInterval(() => {
      void step();
    }, 1600);
  };

  const initialConfig = getServerConfig();

  return {
    isPolling: false,
    isScanning: false,
    connectionMode: 'bluetooth',
    connectionState: 'disconnected',
    pairedDevices: [],
    pairedAdapter: null,
    vehicle: {
      vin: 'Not Connected',
      make: 'SUZUKI',
      model: 'Wagon R',
      year: 2022,
    },
    vehicleCatalog: DEFAULT_VEHICLE_CATALOG,
    dtcCatalog: dtcDatabase as DtcKnowledgeItem[],
    mlHealth: null,
    backendOnline: false,
    apiUrl: initialConfig.apiUrl,
    mlApiUrl: initialConfig.mlApiUrl,
    healthScore: 100,
    sensors: INITIAL_SENSORS,
    dtcs: [],
    history: [],
    lastUpdatedAt: null,
    lastPredictModel: null,
    lastError: null,

    initializeApp: async () => {
      const cfg = await loadServerConfig();
      set({ apiUrl: cfg.apiUrl, mlApiUrl: cfg.mlApiUrl });

      try {
        const savedVehicle = await AsyncStorage.getItem(VEHICLE_STORAGE_KEY);
        if (savedVehicle) {
          const parsed = JSON.parse(savedVehicle) as { make?: string; model?: string };
          if (parsed.make && parsed.model) {
            set((state) => ({
              vehicle: { ...state.vehicle, make: parsed.make!, model: parsed.model! },
            }));
          }
        }
      } catch {
        // Keep default vehicle
      }

      try {
        const savedHistory = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);
        if (savedHistory) {
          const parsed = JSON.parse(savedHistory) as ScanHistoryItem[];
          if (Array.isArray(parsed)) {
            set({ history: parsed });
          }
        }
      } catch {
        // Keep empty history
      }

      await Promise.all([get().loadCatalogs(), get().loadHistory()]);
    },

    updateServerUrls: async (apiUrl, mlApiUrl) => {
      const saved = await saveServerConfig({ apiUrl, mlApiUrl });
      set({ apiUrl: saved.apiUrl, mlApiUrl: saved.mlApiUrl });
      await Promise.all([get().loadCatalogs(), get().loadHistory()]);
    },

    loadCatalogs: async () => {
      const [mlHealth, backendOnline] = await Promise.all([
        fetchMlHealth(),
        checkBackendHealth(),
      ]);
      set({ mlHealth, backendOnline });

      try {
        const mlVehicles = await fetchVehiclesFromMl();
        const flattened = mlVehicles.flatMap((group) =>
          group.models.map((model) => ({ brand: group.brand, model }))
        );
        if (flattened.length > 0) {
          set({ vehicleCatalog: flattened });
        }
      } catch {
        try {
          const dbVehicles = await fetchVehiclesFromDb();
          if (dbVehicles.length > 0) {
            set({
              vehicleCatalog: dbVehicles.map((v) => ({ brand: v.brand, model: v.model })),
            });
          }
        } catch {
          // Embedded 28-vehicle catalog remains active
        }
      }

      const { make, model } = get().vehicle;
      try {
        const mlDtcs = await fetchDtcCatalogFromMl(make, model);
        if (mlDtcs.length > 0) {
          set({ dtcCatalog: mlDtcs });
          return;
        }
      } catch {
        // Try backend DB next
      }

      try {
        const dbDtcs = await fetchAllDtcsFromDb();
        if (dbDtcs.length > 0) {
          set({ dtcCatalog: dbDtcs });
        }
      } catch {
        // Embedded dtc.json remains active
      }
    },

    loadHistory: async () => {
      try {
        const rows = await fetchPublicHistoryFromDb();
        const remote: ScanHistoryItem[] = rows.map((row) => ({
          id: row.id,
          vehicle: `${row.year} ${row.make} ${row.model}`,
          vin: row.vin,
          healthScore: row.health_score,
          status: row.status,
          scannedAt: row.scanned_at,
          dtcs: (row.dtcs || []).map((d) => ({
            code: d.code,
            title: d.title,
            severity: d.severity,
            affectedSystem: d.affected_system,
          })),
        }));
        const localOnly = get().history.filter((h) => h.id.startsWith('local-'));
        const merged = [...localOnly, ...remote].slice(0, 30);
        set({ history: merged, backendOnline: true });
        void persistHistoryLocally(merged);
      } catch {
        // Keep persisted AsyncStorage history when running standalone offline
      }
    },

    setVehicleModel: (brand, model) => {
      set((state) => ({
        vehicle: {
          ...state.vehicle,
          make: brand,
          model,
        },
      }));
      void AsyncStorage.setItem(VEHICLE_STORAGE_KEY, JSON.stringify({ make: brand, model }));
      void get().loadCatalogs();
    },

    scanPairedBluetoothDevices: async () => {
      set({ connectionState: 'scanning', lastError: null });
      try {
        const devices = await elm327Bluetooth.getPairedDevices();
        set({ pairedDevices: devices, connectionState: 'disconnected' });
        return devices;
      } catch (err: any) {
        set({
          connectionState: 'error',
          lastError: err?.message || 'Failed to read paired Bluetooth devices',
        });
        throw err;
      }
    },

    connectBluetoothDevice: async (device) => {
      stopPollingLoop();
      set({
        connectionMode: 'bluetooth',
        connectionState: 'connecting',
        lastError: null,
      });

      try {
        const adapterInfo = await elm327Bluetooth.connect(device);
        const ecuVin = await elm327Bluetooth.readVin();
        set((state) => ({
          connectionState: 'connected',
          isPolling: true,
          pairedAdapter: adapterInfo,
          vehicle: {
            ...state.vehicle,
            vin: ecuVin || state.vehicle.vin,
          },
        }));
        startPollingLoop();
      } catch (err: any) {
        set({
          connectionState: 'error',
          isPolling: false,
          pairedAdapter: null,
          lastError: err?.message || 'Could not connect to ELM327 adapter',
        });
        throw err;
      }
    },

    disconnectAdapter: async () => {
      stopPollingLoop();
      notifiedCodes.clear();
      await elm327Bluetooth.disconnect();
      set((state) => ({
        connectionState: 'disconnected',
        isPolling: false,
        pairedAdapter: null,
        sensors: INITIAL_SENSORS,
        dtcs: [],
        healthScore: 100,
        lastUpdatedAt: null,
        lastPredictModel: null,
        vehicle: { ...state.vehicle, vin: 'Not Connected' },
      }));
    },

    runDiagnosticScan: async () => {
      set({ isScanning: true, lastError: null });
      try {
        if (!elm327Bluetooth.isConnected()) {
          set({
            lastError: 'Connect your ELM327 Bluetooth adapter first.',
          });
          return;
        }
        const readings = await elm327Bluetooth.readSensorReadings();
        const dtcResult = await elm327Bluetooth.readDtcs();
        const source =
          dtcResult.stored.length === 0 && dtcResult.pending.length > 0
            ? 'obd-pending'
            : 'obd-stored';
        await applyReadingsAndDetect(readings, dtcResult.combined, source, true);
      } finally {
        set({ isScanning: false });
      }
    },

    clearDtcWithConfirmation: async (code) => {
      if (elm327Bluetooth.isConnected()) {
        await elm327Bluetooth.clearDtcs();
      }
      notifiedCodes.delete(code);

      const remaining = get().dtcs.filter((d) => d.code !== code);
      const nextScore = calculateHealthScore(remaining, get().sensors);
      const nextHistory = get().history.map((h) =>
        h.status === 'open' ? { ...h, status: 'resolved' as const } : h
      );

      set({
        dtcs: remaining,
        healthScore: nextScore,
        history: nextHistory,
      });
      void persistHistoryLocally(nextHistory);

      const latestOpen = get().history.find((h) => h.status === 'resolved' && !h.id.startsWith('local-'));
      if (latestOpen) {
        try {
          await resolveScanInDb(latestOpen.id);
        } catch {
          // Ignore backend sync error
        }
      }
    },

    clearAllDtcs: async () => {
      if (elm327Bluetooth.isConnected()) {
        await elm327Bluetooth.clearDtcs();
      }
      notifiedCodes.clear();
      const nextScore = calculateHealthScore([], get().sensors);
      const openIds = get().history.filter((h) => h.status === 'open' && !h.id.startsWith('local-')).map((h) => h.id);
      const nextHistory = get().history.map((h) =>
        h.status === 'open' ? { ...h, status: 'resolved' as const } : h
      );

      set({
        dtcs: [],
        healthScore: nextScore,
        history: nextHistory,
      });
      void persistHistoryLocally(nextHistory);

      for (const scanId of openIds) {
        try {
          await resolveScanInDb(scanId);
        } catch {
          // Ignore
        }
      }
    },
  };
});
