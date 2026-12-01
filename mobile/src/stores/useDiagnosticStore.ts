import { create } from 'zustand';
import {
  ConnectionMode,
  ConnectionState,
  DiagnosticTroubleCode,
  SensorReading,
  VehicleInfo,
} from '@/types/diagnostic';

interface DiagnosticStore {
  isDemoMode: boolean;
  connectionMode: ConnectionMode;
  connectionState: ConnectionState;
  vehicle: VehicleInfo;
  healthScore: number;
  sensors: SensorReading[];
  dtcs: DiagnosticTroubleCode[];
  setConnectionState: (state: ConnectionState) => void;
  setConnectionMode: (mode: ConnectionMode) => void;
  clearDtcWithConfirmation: (code: string) => void;
}

const DEMO_SENSORS: SensorReading[] = [
  { id: 'rpm', name: 'Engine RPM', shortName: 'RPM', value: 2840, unit: 'rpm', status: 'normal', history: [850, 1400, 2100, 2600, 2840] },
  { id: 'coolant', name: 'Coolant Temp', shortName: 'Coolant', value: 92, unit: '°C', status: 'normal', history: [84, 87, 89, 91, 92] },
  { id: 'maf', name: 'Mass Air Flow', shortName: 'MAF', value: 4.62, unit: 'g/s', status: 'warning', history: [5.1, 4.9, 4.7, 4.65, 4.62] },
  { id: 'fuel_trim', name: 'Fuel Trim', shortName: 'Fuel Trim', value: -3.1, unit: '%', status: 'normal', history: [-1.2, -2.0, -2.8, -3.0, -3.1] },
];

const DEMO_DTCS: DiagnosticTroubleCode[] = [
  {
    code: 'P0101',
    title: 'Mass Air Flow (MAF) Sensor Circuit Range/Performance',
    severity: 'critical',
    affectedSystem: 'Air Intake & Fuel Metering',
    detectedAt: '2026-12-01 15:10',
    isCombinedFault: true,
    driverMeaning:
      'The MAF sensor is not sending the expected airflow signal to the ECU. It can affect the air-fuel mixture and engine performance.',
    symptoms: [
      'Reduced engine power',
      'Rough or unstable idle',
      'Higher fuel consumption',
      'Check Engine light (MIL) ON',
    ],
    possibleCauses: [
      { label: 'Dirty or contaminated MAF sensor', confirmed: true },
      { label: 'Air intake leak (cracked hose)', confirmed: false },
      { label: 'Faulty MAF sensor', confirmed: false },
      { label: 'Wiring or connector issue', confirmed: false },
    ],
    recommendedActions: [
      'Inspect and clean the MAF sensor (use MAF cleaner only).',
      'Check the air intake hose for cracks or vacuum leaks.',
      'Inspect the MAF wiring harness and connector pins.',
      'If the issue persists, seek professional inspection before replacing the sensor.',
    ],
  },
];

export const useDiagnosticStore = create<DiagnosticStore>((set) => ({
  isDemoMode: true,
  connectionMode: 'bluetooth',
  connectionState: 'connected',
  vehicle: {
    vin: 'JTDBR32E020123456',
    make: 'Toyota',
    model: 'Corolla',
    year: 2022,
  },
  healthScore: 86,
  sensors: DEMO_SENSORS,
  dtcs: DEMO_DTCS,
  setConnectionState: (connectionState) => set({ connectionState }),
  setConnectionMode: (connectionMode) => set({ connectionMode }),
  clearDtcWithConfirmation: (code) =>
    set((state) => ({
      dtcs: state.dtcs.filter((d) => d.code !== code),
    })),
}));
