import { PermissionsAndroid, Platform } from 'react-native';

export interface BluetoothDeviceInfo {
  id: string;
  name: string;
  address: string;
}

/**
 * ELM327 Bluetooth Classic (SPP) service for Android.
 * Requires an Expo Development Build (`npx expo run:android`) with `react-native-bluetooth-classic`.
 */
class Elm327BluetoothService {
  private device: any = null;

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
      id: d.id,
      name: d.name || 'Unknown OBD-II',
      address: d.address,
    }));
  }

  async connect(address: string): Promise<void> {
    const bt = this.getBtModule();
    this.device = await bt.connectToDevice(address);
    await this.initializeElm327();
  }

  private async initializeElm327(): Promise<void> {
    const initCommands = ['ATZ', 'ATE0', 'ATL0', 'ATSP0'];
    for (const cmd of initCommands) {
      await this.sendCommand(cmd);
    }
  }

  async sendCommand(command: string): Promise<string> {
    if (!this.device) throw new Error('ELM327 not connected');
    await this.device.write(`${command}\r`);
    const response: string = await this.device.read();
    return response?.trim() || '';
  }

  async disconnect(): Promise<void> {
    if (this.device) {
      await this.device.disconnect();
      this.device = null;
    }
  }
}

export const elm327Bluetooth = new Elm327BluetoothService();
