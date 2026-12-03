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

const INITIAL_SENSORS: SensorReading[] = [
  { id: 'rpm', name: 'Engine RPM', shortName: 'RPM', value: null, unit: 'rpm', status: 'unavailable', history: [] },
  { id: 'coolant', name: 'Coolant Temp', shortName: 'Coolant', value: null, unit: '°C', status: 'unavailable', history: [] },
  { id: 'maf', name: 'Mass Air Flow', shortName: 'MAF', value: null, unit: 'g/s', status: 'unavailable', history: [] },
  { id: 'fuel_trim', name: 'Fuel Trim', shortName: 'Fuel Trim', value: null, unit: '%', status: 'unavailable', history: [] },
];

export const useDiagnosticStore = create<DiagnosticStore>((set) => ({
  isDemoMode: false,
  connectionMode: 'bluetooth',
  connectionState: 'disconnected',
  vehicle: {
    vin: 'Not Connected',
    make: 'Select',
    model: 'Vehicle',
    year: 2024,
  },
  healthScore: 100,
  sensors: INITIAL_SENSORS,
  dtcs: [],
  setConnectionState: (connectionState) => set({ connectionState }),
  setConnectionMode: (connectionMode) => set({ connectionMode }),
  clearDtcWithConfirmation: (code) =>
    set((state) => ({
      dtcs: state.dtcs.filter((d) => d.code !== code),
    })),
}));
