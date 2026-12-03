import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Typography } from '@/theme/tokens';
import { useDiagnosticStore } from '@/stores/useDiagnosticStore';
import { GlassCard } from '@/components/GlassCard';
import { HealthScoreGauge } from '@/components/HealthScoreGauge';
import { SensorCard } from '@/components/SensorCard';
import { GradientButton } from '@/components/GradientButton';

export default function DashboardScreen() {
  const router = useRouter();
  const {
    vehicle,
    vehicleCatalog,
    healthScore,
    sensors,
    dtcs,
    connectionState,
    isPolling,
    isScanning,
    pairedDevices,
    pairedAdapter,
    lastUpdatedAt,
    lastPredictModel,
    lastError,
    mlHealth,
    loadCatalogs,
    loadHistory,
    setVehicleModel,
    scanPairedBluetoothDevices,
    connectBluetoothDevice,
    disconnectAdapter,
    runDiagnosticScan,
  } = useDiagnosticStore();

  const [showDeviceModal, setShowDeviceModal] = useState(false);
  const [showVehicleModal, setShowVehicleModal] = useState(false);

  useEffect(() => {
    void loadCatalogs();
    void loadHistory();
  }, [loadCatalogs, loadHistory]);

  const showMessage = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const handleBluetoothScan = async () => {
    if (Platform.OS !== 'android') {
      showMessage(
        'ELM327 Bluetooth',
        'Bluetooth Classic (SPP) ELM327 connection works on Android devices (`npx expo run:android`).'
      );
      return;
    }

    try {
      const devices = await scanPairedBluetoothDevices();
      if (devices.length === 0) {
        showMessage(
          'No Paired OBD-II Found',
          'Pair your ELM327 adapter (PIN 1234 or 0000) in Android Bluetooth Settings first.'
        );
        return;
      }
      setShowDeviceModal(true);
    } catch (err: any) {
      showMessage('Bluetooth Scan Failed', err?.message || 'Could not scan paired devices.');
    }
  };

  const handleSelectBluetoothDevice = async (device: (typeof pairedDevices)[number]) => {
    setShowDeviceModal(false);
    try {
      await connectBluetoothDevice(device);
      showMessage('ELM327 Paired & Connected', `Streaming live OBD-II telemetry from ${device.name}.`);
    } catch (err: any) {
      showMessage('Connection Failed', err?.message || 'Could not connect to ELM327.');
    }
  };

  const handleQuickScan = async () => {
    await runDiagnosticScan();
    router.push('/dtc');
  };

  const isConnected = connectionState === 'connected' && pairedAdapter !== null;
  const hasFaults = dtcs.length > 0;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.brand}>AutoDiagnose</Text>
          <View
            style={[
              styles.conditionPill,
              hasFaults ? styles.conditionFault : styles.conditionNormal,
            ]}
          >
            <Text
              style={[
                styles.conditionPillText,
                { color: hasFaults ? Colors.critical : Colors.healthy },
              ]}
            >
              {hasFaults ? `FAULT DETECTED (${dtcs.length})` : 'ENGINE NORMAL'}
            </Text>
          </View>
        </View>

        <Text style={styles.title}>Vehicle Health Monitor</Text>

        <GlassCard style={styles.connectionCard}>
          <View style={styles.rowBetween}>
            <Text style={[styles.connectedText, !isConnected && { color: Colors.warning }]}>
              ● {isConnected ? 'Connected (ELM327 Bluetooth)' : connectionState.toUpperCase()}
            </Text>
            <Pressable onPress={() => setShowVehicleModal(true)} style={styles.changeVehicleBtn}>
              <Text style={styles.changeVehicleText}>Change Vehicle</Text>
            </Pressable>
          </View>

          <Text style={styles.vehicleName}>
            {vehicle.year} {vehicle.make} {vehicle.model}
          </Text>
          <Text style={styles.vin}>VIN: {vehicle.vin}</Text>

          {pairedAdapter && (
            <View style={styles.adapterBox}>
              <Text style={styles.adapterHeading}>Paired ELM327 Adapter Details</Text>
              <Text style={styles.adapterLine}>Device: {pairedAdapter.name}</Text>
              <Text style={styles.adapterLine}>Address: {pairedAdapter.address}</Text>
              <Text style={styles.adapterLine}>Firmware: {pairedAdapter.firmware}</Text>
              <Text style={styles.adapterLine}>Protocol: {pairedAdapter.protocol}</Text>
              <Text style={styles.adapterLine}>
                Live Stream: {isPolling ? 'Active (1.6s interval)' : 'Paused'}
                {lastUpdatedAt ? ` • Last update ${lastUpdatedAt}` : ''}
              </Text>
            </View>
          )}

          {lastError && <Text style={styles.errorText}>{lastError}</Text>}

          <View style={styles.actionRow}>
            {!isConnected ? (
              <Pressable onPress={handleBluetoothScan} style={[styles.btButton, styles.flexBtn]}>
                <Text style={styles.btButtonText}>Connect ELM327 (Bluetooth)</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => void disconnectAdapter()}
                style={[styles.disconnectButton, styles.flexBtn]}
              >
                <Text style={styles.disconnectText}>Disconnect ELM327</Text>
              </Pressable>
            )}
          </View>
        </GlassCard>

        <HealthScoreGauge score={healthScore} />

        <GlassCard style={styles.mlCard}>
          <Text style={styles.mlHeading}>Diagnostic Engine Status</Text>
          <Text style={styles.mlDetail}>
            ML API: {mlHealth ? (mlHealth.catalog_ready ? 'Catalog Online (28 vehicles / 728 rows)' : 'Catalog Missing') : 'Offline Fallback (dtc.json)'}
          </Text>
          <Text style={styles.mlDetail}>
            Sensor Classifier: {mlHealth?.model_ready ? `Loaded (${mlHealth.model_version})` : 'Awaiting labelled OBD dataset — active via OBD-II DTC + threshold checks'}
          </Text>
          {lastPredictModel && (
            <Text style={styles.mlDetail}>Last evaluation source: {lastPredictModel}</Text>
          )}
        </GlassCard>

        <Text style={styles.sectionTitle}>Live OBD-II Telemetry (8 Sensors)</Text>
        <View style={styles.grid}>
          {sensors.map((sensor) => (
            <SensorCard key={sensor.id} sensor={sensor} />
          ))}
        </View>

        <View style={styles.scanBtnWrapper}>
          <GradientButton
            title={isScanning ? 'Scanning ECU...' : 'Scan ECU & Identify Faults'}
            onPress={() => void handleQuickScan()}
          />
        </View>
      </ScrollView>

      {/* Paired Bluetooth Devices Modal */}
      <Modal visible={showDeviceModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Paired ELM327 Adapter</Text>
            <ScrollView style={styles.modalList}>
              {pairedDevices.map((dev) => (
                <Pressable
                  key={dev.address}
                  onPress={() => void handleSelectBluetoothDevice(dev)}
                  style={styles.modalItem}
                >
                  <Text style={styles.modalItemTitle}>{dev.name}</Text>
                  <Text style={styles.modalItemSub}>{dev.address}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable onPress={() => setShowDeviceModal(false)} style={styles.modalCloseBtn}>
              <Text style={styles.modalCloseText}>Cancel</Text>
            </Pressable>
          </GlassCard>
        </View>
      </Modal>

      {/* Vehicle Catalog Modal */}
      <Modal visible={showVehicleModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <GlassCard style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Vehicle (Dataset Catalog)</Text>
            <ScrollView style={styles.modalList}>
              {vehicleCatalog.map((item) => {
                const selected = item.brand === vehicle.make && item.model === vehicle.model;
                return (
                  <Pressable
                    key={`${item.brand}-${item.model}`}
                    onPress={() => {
                      setVehicleModel(item.brand, item.model);
                      setShowVehicleModal(false);
                    }}
                    style={[styles.modalItem, selected && styles.modalItemActive]}
                  >
                    <Text style={styles.modalItemTitle}>
                      {item.brand} {item.model}
                    </Text>
                    <Text style={styles.modalItemSub}>
                      {selected ? 'Selected' : 'Tap to select'}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable onPress={() => setShowVehicleModal(false)} style={styles.modalCloseBtn}>
              <Text style={styles.modalCloseText}>Close</Text>
            </Pressable>
          </GlassCard>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.primaryBg },
  container: { padding: Spacing.screenPadding, gap: Spacing.cardGap },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: Colors.primaryAccent, fontSize: 16, fontWeight: '700' },
  conditionPill: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  conditionNormal: { backgroundColor: 'rgba(0, 245, 155, 0.14)', borderColor: Colors.healthy },
  conditionFault: { backgroundColor: 'rgba(255, 53, 77, 0.16)', borderColor: Colors.critical },
  conditionPillText: { fontSize: 11, fontWeight: '700' },
  title: { ...Typography.screenTitle, color: Colors.primaryText },
  connectionCard: { gap: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  connectedText: { color: Colors.healthy, fontSize: 13, fontWeight: '700' },
  changeVehicleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: Colors.secondarySurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  changeVehicleText: { color: Colors.primaryAccent, fontSize: 12, fontWeight: '600' },
  vehicleName: { color: Colors.primaryText, fontSize: 18, fontWeight: '700' },
  vin: { color: Colors.secondaryText, fontSize: 12 },
  adapterBox: {
    marginTop: 6,
    padding: 10,
    borderRadius: 12,
    backgroundColor: Colors.secondarySurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 3,
  },
  adapterHeading: { color: Colors.primaryAccent, fontSize: 12, fontWeight: '700', marginBottom: 2 },
  adapterLine: { color: Colors.primaryText, fontSize: 12 },
  errorText: { color: Colors.critical, fontSize: 12, marginTop: 4 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  flexBtn: { flex: 1 },
  btButton: {
    backgroundColor: Colors.secondarySurface,
    borderColor: Colors.primaryAccent,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btButtonText: { color: Colors.primaryAccent, fontSize: 13, fontWeight: '700' },
  disconnectButton: {
    backgroundColor: 'rgba(255, 53, 77, 0.14)',
    borderColor: Colors.critical,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  disconnectText: { color: Colors.critical, fontSize: 13, fontWeight: '700' },
  mlCard: { gap: 4 },
  mlHeading: { color: Colors.primaryAccent, fontSize: 13, fontWeight: '700' },
  mlDetail: { color: Colors.secondaryText, fontSize: 12 },
  sectionTitle: { ...Typography.cardHeading, color: Colors.primaryText, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  scanBtnWrapper: { marginTop: 8, marginBottom: 16 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { maxHeight: '75%', gap: 12 },
  modalTitle: { color: Colors.primaryText, fontSize: 17, fontWeight: '700' },
  modalList: { maxHeight: 340 },
  modalItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 6,
    backgroundColor: Colors.secondarySurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  modalItemActive: { borderColor: Colors.primaryAccent },
  modalItemTitle: { color: Colors.primaryText, fontSize: 14, fontWeight: '600' },
  modalItemSub: { color: Colors.secondaryText, fontSize: 12, marginTop: 2 },
  modalCloseBtn: {
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.secondarySurface,
  },
  modalCloseText: { color: Colors.primaryAccent, fontWeight: '700' },
});
