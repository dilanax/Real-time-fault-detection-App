export type ConnectionMode = 'bluetooth' | 'wifi';
export type ConnectionState = 'disconnected' | 'scanning' | 'connecting' | 'connected' | 'error';
export type SeverityLevel = 'critical' | 'warning' | 'info';

export interface SensorReading {
  id: string;
  name: string;
  shortName: string;
  value: number | null;
  unit: string;
  status: 'normal' | 'warning' | 'critical' | 'unavailable';
  history: number[];
}

export interface DiagnosticTroubleCode {
  code: string;
  title: string;
  severity: SeverityLevel;
  affectedSystem: string;
  detectedAt: string;
  isCombinedFault: boolean;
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
