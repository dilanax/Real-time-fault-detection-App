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

/**
 * Parses raw OBD-II hex response bytes (e.g. "41 0C 1A F8") into engineering units.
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

/**
 * ELM327 Simulator for development and unit testing without physical hardware.
 */
export class Elm327Simulator {
  private tick = 0;

  readNextWindow(): ObdReadings {
    this.tick += 1;
    const wave = Math.sin(this.tick * 0.4);
    return {
      rpm: Math.round(2100 + wave * 350),
      speed: Math.round(54 + wave * 8),
      ect: 92,
      iat: 31,
      tps: Math.round((18.4 + wave * 2.5) * 10) / 10,
      maf: Math.round((7.9 + wave * 0.6) * 100) / 100,
      map: Math.round(41 + wave * 3),
      o2: Math.round((0.74 + wave * 0.08) * 100) / 100,
    };
  }
}
