import { SensorKey, SensorStatus } from '@/obd/pidParser';

export type ConnectionMode = 'bluetooth' | 'wifi';
export type ConnectionState = 'disconnected' | 'scanning' | 'connecting' | 'connected' | 'error';
export type SeverityLevel = 'critical' | 'warning' | 'info';

export interface SensorReading {
  id: SensorKey;
  pid: string;
  name: string;
  shortName: string;
  value: number | null;
  unit: string;
  rangeLabel: string;
  status: SensorStatus;
  history: number[];
}

export interface DiagnosticTroubleCode {
  code: string;
  title: string;
  severity: SeverityLevel;
  affectedSystem: string;
  detectedAt: string;
  isCombinedFault: boolean;
  source: 'obd-stored' | 'obd-pending' | 'ml-model';
  driverMeaning: string;
  symptoms: string[];
  possibleCauses: Array<{ label: string; confirmed: boolean }>;
  recommendedActions: string[];
}

export interface VehicleInfo {
  vin: string;
  make: string;
  model: string;
  year: number;
}

export interface VehicleCatalogEntry {
  brand: string;
  model: string;
}

export interface PairedAdapterInfo {
  id: string;
  name: string;
  address: string;
  firmware: string;
  protocol: string;
  connectedAt: string;
}

export interface ScanHistoryItem {
  id: string;
  vehicle: string;
  vin: string;
  healthScore: number;
  status: 'open' | 'resolved';
  scannedAt: string;
  dtcs: Array<{
    code: string;
    title: string;
    severity: SeverityLevel;
    affectedSystem: string;
  }>;
}
