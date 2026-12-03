export interface ObdReadings {
  rpm: number | null;
  speed: number | null;
  ect: number | null;
  iat: number | null;
  tps: number | null;
  maf: number | null;
  map: number | null;
  o2: number | null;
}

export type SensorKey = keyof ObdReadings;

export interface SensorMeta {
  id: SensorKey;
  pid: string;
  name: string;
  shortName: string;
  unit: string;
  rangeLabel: string;
}

export const SENSOR_CATALOG: SensorMeta[] = [
  { id: 'rpm', pid: '010C', name: 'Engine RPM', shortName: 'RPM', unit: 'rpm', rangeLabel: '0 – 8000' },
  { id: 'speed', pid: '010D', name: 'Vehicle Speed', shortName: 'Speed', unit: 'km/h', rangeLabel: '0 – 250' },
  { id: 'ect', pid: '0105', name: 'Coolant Temp (ECT)', shortName: 'ECT', unit: '°C', rangeLabel: '-40 – 120' },
  { id: 'iat', pid: '010F', name: 'Intake Air Temp (IAT)', shortName: 'IAT', unit: '°C', rangeLabel: '-40 – 120' },
  { id: 'tps', pid: '0111', name: 'Throttle Position (TPS)', shortName: 'TPS', unit: '%', rangeLabel: '0 – 100' },
  { id: 'maf', pid: '0110', name: 'Mass Air Flow (MAF)', shortName: 'MAF', unit: 'g/s', rangeLabel: '0 – 100' },
  { id: 'map', pid: '010B', name: 'Manifold Pressure (MAP)', shortName: 'MAP', unit: 'kPa', rangeLabel: '10 – 255' },
  { id: 'o2', pid: '0114', name: 'Oxygen Sensor (O2)', shortName: 'O2', unit: 'V', rangeLabel: '0.1 – 0.9' },
];

export type SensorStatus = 'normal' | 'warning' | 'critical' | 'unavailable';

export function evaluateSensorStatus(id: SensorKey, value: number | null): SensorStatus {
  if (value === null || Number.isNaN(value)) return 'unavailable';
  switch (id) {
    case 'rpm':
      if (value > 6500) return 'critical';
      if (value > 5200) return 'warning';
      return 'normal';
    case 'speed':
      if (value > 180) return 'warning';
      return 'normal';
    case 'ect':
      if (value >= 112) return 'critical';
      if (value >= 102 || value < -20) return 'warning';
      return 'normal';
    case 'iat':
      if (value >= 80) return 'critical';
      if (value >= 60) return 'warning';
      return 'normal';
    case 'tps':
      if (value > 98) return 'warning';
      return 'normal';
    case 'maf':
      if (value > 150 || value === 0) return 'warning';
      return 'normal';
    case 'map':
      if (value > 230 || value < 12) return 'warning';
      return 'normal';
    case 'o2':
      if (value > 1.25) return 'critical';
      if (value < 0.05 || value > 0.95) return 'warning';
      return 'normal';
  }
}

/**
 * Compact on-device fault-rule check used when no trained remote ML model is reachable
 * and the ECU has not yet stored a formal DTC.
 */
export function detectOnDeviceSensorFaults(readings: ObdReadings): string[] {
  const codes: string[] = [];
  if (readings.ect !== null && readings.ect >= 112) codes.push('P0118');
  else if (readings.ect !== null && readings.ect <= -35) codes.push('P0117');

  if (readings.tps !== null && readings.tps >= 98 && readings.rpm !== null && readings.rpm < 1200) {
    codes.push('P0123');
  }
  if (readings.maf !== null && readings.maf <= 0.4 && readings.rpm !== null && readings.rpm >= 1000) {
    codes.push('P0102');
  }
  if (readings.map !== null && readings.map >= 235) {
    codes.push('P0108');
  }
  if (readings.o2 !== null && readings.o2 >= 1.25) {
    codes.push('P0132');
  }
  return codes;
}

/**
 * Strips ELM327 prompts, noise lines, and normalizes whitespace.
 */
export function cleanElmResponse(raw: string): string {
  return raw
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/>/g, '').trim())
    .filter(
      (line) =>
        line.length > 0 &&
        !/^(SEARCHING|BUS INIT|STOPPED|NO DATA|UNABLE TO CONNECT|CAN ERROR|\?)/i.test(line)
    )
    .join(' ');
}

function tokenizeHexBytes(cleaned: string): string[] {
  const tokens = cleaned.toUpperCase().match(/[0-9A-F]{2}/g);
  return tokens ?? [];
}

/**
 * Extracts data hex bytes from an ELM327 response for a Mode 01 PID (e.g. "010C").
 */
export function extractPidDataBytes(pid: string, rawResponse: string): string[] {
  const cleaned = cleanElmResponse(rawResponse);
  if (!cleaned) return [];
  const bytes = tokenizeHexBytes(cleaned);
  const pidByte = pid.slice(2, 4).toUpperCase();

  for (let i = 0; i < bytes.length - 1; i += 1) {
    if (bytes[i] === '41' && bytes[i + 1] === pidByte) {
      return bytes.slice(i + 2);
    }
  }
  return [];
}

/**
 * Parses raw OBD-II hex response bytes (e.g. ["1A", "F8"]) into engineering units.
 */
export function parsePidResponse(pid: string, hexBytes: string[]): number | null {
  const bytes = hexBytes.map((b) => parseInt(b, 16));
  if (bytes.some(Number.isNaN)) return null;

  switch (pid.toUpperCase()) {
    case '010C': // RPM: ((A * 256) + B) / 4
      return bytes.length >= 2 ? Math.round(((bytes[0] * 256 + bytes[1]) / 4) * 10) / 10 : null;
    case '010D': // Speed (km/h): A
      return bytes.length >= 1 ? bytes[0] : null;
    case '0105': // Engine Coolant Temp (°C): A - 40
      return bytes.length >= 1 ? bytes[0] - 40 : null;
    case '010F': // Intake Air Temp (°C): A - 40
      return bytes.length >= 1 ? bytes[0] - 40 : null;
    case '0111': // Throttle Position (%): (A * 100) / 255
      return bytes.length >= 1 ? Math.round(((bytes[0] * 100) / 255) * 10) / 10 : null;
    case '0110': // MAF (g/s): ((A * 256) + B) / 100
      return bytes.length >= 2 ? Math.round(((bytes[0] * 256 + bytes[1]) / 100) * 100) / 100 : null;
    case '010B': // MAP (kPa): A
      return bytes.length >= 1 ? bytes[0] : null;
    case '0114': // O2 Sensor Voltage (V): A / 200
      return bytes.length >= 1 ? Math.round((bytes[0] / 200) * 100) / 100 : null;
    default:
      return null;
  }
}

const DTC_SYSTEM_PREFIX = ['P', 'C', 'B', 'U'] as const;

/**
 * Decodes Mode 03 ("43") stored or Mode 07 ("47") pending OBD-II DTC responses.
 */
export function parseDtcResponse(rawResponse: string, modeHeader: '43' | '47' = '43'): string[] {
  const cleaned = cleanElmResponse(rawResponse);
  if (!cleaned) return [];

  const bytes = tokenizeHexBytes(cleaned);
  const headerIdx = bytes.indexOf(modeHeader);
  if (headerIdx === -1) return [];

  let payload = bytes.slice(headerIdx + 1);
  // ISO 15765-4 CAN includes a 1-byte DTC count right after 43/47, resulting in an odd byte count.
  if (payload.length % 2 === 1) {
    payload = payload.slice(1);
  }

  const codes: string[] = [];
  for (let i = 0; i + 1 < payload.length; i += 2) {
    const a = parseInt(payload[i], 16);
    const b = parseInt(payload[i + 1], 16);
    if (Number.isNaN(a) || Number.isNaN(b) || (a === 0 && b === 0)) {
      continue;
    }
    const prefix = DTC_SYSTEM_PREFIX[(a >> 6) & 0x03];
    const secondDigit = (a >> 4) & 0x03;
    const thirdDigit = (a & 0x0f).toString(16).toUpperCase();
    const lastTwo = b.toString(16).toUpperCase().padStart(2, '0');
    const code = `${prefix}${secondDigit}${thirdDigit}${lastTwo}`;
    if (/^[PBCU][0-3][0-9A-F]{3}$/.test(code) && !codes.includes(code)) {
      codes.push(code);
    }
  }
  return codes;
}

/**
 * Attempts to decode an ASCII 17-char VIN from an ELM327 Mode 09 PID 02 ("49 02") response.
 */
export function parseVinResponse(rawResponse: string): string | null {
  const cleaned = cleanElmResponse(rawResponse);
  if (!cleaned) return null;

  const bytes = tokenizeHexBytes(cleaned);
  const headerIdx = bytes.findIndex((b, idx) => b === '49' && bytes[idx + 1] === '02');
  if (headerIdx === -1) return null;

  const dataBytes = bytes.slice(headerIdx + 3);
  const ascii = dataBytes
    .map((hex) => parseInt(hex, 16))
    .filter((code) => code >= 0x30 && code <= 0x5a)
    .map((code) => String.fromCharCode(code))
    .join('');

  const match = ascii.match(/[A-HJ-NPR-Z0-9]{17}/);
  return match ? match[0] : null;
}

export type SimulatorScenario = 'normal' | 'P0101' | 'P0118' | 'P0120' | 'P0106' | 'P0130';

/**
 * ELM327 Simulator for development, live presentation demos, and testing without physical hardware.
 */
export class Elm327Simulator {
  private tick = 0;

  readNextWindow(scenario: SimulatorScenario = 'normal'): {
    readings: ObdReadings;
    obd_dtcs: string[];
  } {
    this.tick += 1;
    const wave = Math.sin(this.tick * 0.45);
    const readings: ObdReadings = {
      rpm: Math.round(1420 + wave * 320),
      speed: Math.round(48 + wave * 10),
      ect: 86,
      iat: 32,
      tps: Math.round((14.5 + wave * 2.2) * 10) / 10,
      maf: Math.round((4.8 + wave * 0.5) * 100) / 100,
      map: Math.round(36 + wave * 3),
      o2: Math.round((0.72 + wave * 0.12) * 100) / 100,
    };

    if (scenario === 'P0101') {
      readings.maf = 0.42;
      readings.rpm = Math.round(1850 + wave * 220);
      return { readings, obd_dtcs: ['P0101'] };
    }
    if (scenario === 'P0118') {
      readings.ect = 118;
      return { readings, obd_dtcs: ['P0118'] };
    }
    if (scenario === 'P0120') {
      readings.tps = 99.2;
      readings.rpm = Math.round(2400 + wave * 180);
      return { readings, obd_dtcs: ['P0120'] };
    }
    if (scenario === 'P0106') {
      readings.map = 238;
      return { readings, obd_dtcs: ['P0106'] };
    }
    if (scenario === 'P0130') {
      readings.o2 = 1.32;
      return { readings, obd_dtcs: ['P0130'] };
    }

    return { readings, obd_dtcs: [] };
  }
}
