import { PermissionsAndroid, Platform } from 'react-native';
import {
  cleanElmResponse,
  extractPidDataBytes,
  ObdReadings,
  parseDtcResponse,
  parsePidResponse,
  parseVinResponse,
  SENSOR_CATALOG,
  SensorKey,
} from './pidParser';

export interface BluetoothDeviceInfo {
  id: string;
  name: string;
  address: string;
}

export interface ConnectedElmInfo extends BluetoothDeviceInfo {
  firmware: string;
  protocol: string;
  connectedAt: string;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * ELM327 Bluetooth Classic (SPP) service for Android.
 * Requires an Expo Development Build (`npx expo run:android`) with `react-native-bluetooth-classic`.
 */
class Elm327BluetoothService {
  private device: any = null;
  private deviceInfo: ConnectedElmInfo | null = null;

  private getBtModule() {
    if (Platform.OS !== 'android') {
      throw new Error('Bluetooth Classic (SPP) is only supported on Android');
    }
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('react-native-bluetooth-classic');
    return mod?.default || mod;
  }

  async requestBluetoothPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') return false;
    if (Platform.Version >= 31) {
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);
      return (
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] === PermissionsAndroid.RESULTS.GRANTED &&
        results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] === PermissionsAndroid.RESULTS.GRANTED
      );
    }
    const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  }

  async getPairedDevices(): Promise<BluetoothDeviceInfo[]> {
    const hasPermission = await this.requestBluetoothPermissions();
    if (!hasPermission) {
      throw new Error('Bluetooth permission denied. Please allow Nearby Devices / Location in Settings.');
    }
    const bt = this.getBtModule();
    const devices = await bt.getBondedDevices();
    return devices.map((d: any) => ({
      id: d.id || d.address,
      name: d.name || 'Unknown OBD-II',
      address: d.address,
    }));
  }

  async connect(device: BluetoothDeviceInfo | string): Promise<ConnectedElmInfo> {
    const bt = this.getBtModule();
    const target: BluetoothDeviceInfo =
      typeof device === 'string'
        ? { id: device, name: 'ELM327 OBD-II', address: device }
        : device;

    if (this.device) {
      await this.disconnect();
    }

    this.device = await bt.connectToDevice(target.address);
    const { firmware, protocol } = await this.initializeElm327();

    this.deviceInfo = {
      ...target,
      firmware,
      protocol,
      connectedAt: new Date().toISOString(),
    };
    return this.deviceInfo;
  }

  getConnectedDeviceInfo(): ConnectedElmInfo | null {
    return this.deviceInfo;
  }

  isConnected(): boolean {
    return this.device !== null;
  }

  private async initializeElm327(): Promise<{ firmware: string; protocol: string }> {
    const ati = await this.sendCommand('ATZ', 1200);
    await this.sendCommand('ATE0', 400);
    await this.sendCommand('ATL0', 400);
    await this.sendCommand('ATS1', 400);
    await this.sendCommand('ATSP0', 600);
    const protoRaw = await this.sendCommand('ATDP', 600);

    const firmware = cleanElmResponse(ati) || 'ELM327';
    const protocol = cleanElmResponse(protoRaw) || 'AUTO (OBD-II)';
    return { firmware, protocol };
  }

  async sendCommand(command: string, timeoutMs = 900): Promise<string> {
    if (!this.device) throw new Error('ELM327 not connected');

    try {
      if (typeof this.device.clear === 'function') {
        await this.device.clear();
      }
    } catch {
      // Ignore buffer clear failure if unsupported
    }

    await this.device.write(`${command}\r`);

    let buffer = '';
    const deadline = Date.now() + timeoutMs;

    while (Date.now() < deadline) {
      const chunk: string = (await this.device.read()) || '';
      if (chunk) {
        buffer += chunk;
        if (buffer.includes('>')) {
          break;
        }
      }
      await delay(45);
    }

    return buffer.trim();
  }

  async readSensorReadings(): Promise<ObdReadings> {
    const readings: ObdReadings = {
      rpm: null,
      speed: null,
      ect: null,
      iat: null,
      tps: null,
      maf: null,
      map: null,
      o2: null,
    };

    for (const sensor of SENSOR_CATALOG) {
      try {
        const raw = await this.sendCommand(sensor.pid, 700);
        const bytes = extractPidDataBytes(sensor.pid, raw);
        const value = parsePidResponse(sensor.pid, bytes);
        readings[sensor.id as SensorKey] = value;
      } catch {
        readings[sensor.id as SensorKey] = null;
      }
    }

    return readings;
  }

  async readDtcs(): Promise<{ stored: string[]; pending: string[]; combined: string[] }> {
    const storedRaw = await this.sendCommand('03', 1000);
    const pendingRaw = await this.sendCommand('07', 1000);
    const stored = parseDtcResponse(storedRaw, '43');
    const pending = parseDtcResponse(pendingRaw, '47');
    const combined = Array.from(new Set([...stored, ...pending]));
    return { stored, pending, combined };
  }

  async clearDtcs(): Promise<boolean> {
    const raw = await this.sendCommand('04', 1200);
    return /44|OK/i.test(cleanElmResponse(raw)) || raw.length > 0;
  }

  async readVin(): Promise<string | null> {
    try {
      const raw = await this.sendCommand('0902', 1200);
      return parseVinResponse(raw);
    } catch {
      return null;
    }
  }

  async disconnect(): Promise<void> {
    if (this.device) {
      try {
        await this.device.disconnect();
      } finally {
        this.device = null;
        this.deviceInfo = null;
      }
    }
  }
}

export const elm327Bluetooth = new Elm327BluetoothService();
