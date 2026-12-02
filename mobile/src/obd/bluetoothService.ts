import { Platform } from 'react-native';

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
    return require('react-native-bluetooth-classic').default;
  }

  async getPairedDevices(): Promise<BluetoothDeviceInfo[]> {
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
