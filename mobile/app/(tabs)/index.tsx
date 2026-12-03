import React from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Typography } from '@/theme/tokens';
import { useDiagnosticStore } from '@/stores/useDiagnosticStore';
import { GlassCard } from '@/components/GlassCard';
import { HealthScoreGauge } from '@/components/HealthScoreGauge';
import { SensorCard } from '@/components/SensorCard';
import { GradientButton } from '@/components/GradientButton';
import { elm327Bluetooth } from '@/obd/bluetoothService';

export default function DashboardScreen() {
  const router = useRouter();
  const { vehicle, healthScore, sensors, connectionState, isDemoMode, setConnectionState } = useDiagnosticStore();

  const handleBluetoothConnect = async () => {
    if (Platform.OS === 'web') {
      window.alert('Bluetooth Classic ELM327 works on Android devices.');
      return;
    }
    if (Platform.OS !== 'android') {
      Alert.alert('Bluetooth OBD-II', 'Bluetooth Classic ELM327 works on Android devices.');
      return;
    }
    try {
      setConnectionState('scanning');
      const devices = await elm327Bluetooth.getPairedDevices();
      const obd = devices.find((d) => /obd|elm/i.test(d.name)) || devices[0];
      if (!obd) {
        setConnectionState('disconnected');
        Alert.alert('No Paired OBD-II Found', 'Pair your ELM327 in Android Bluetooth Settings first.');
        return;
      }
      setConnectionState('connecting');
      await elm327Bluetooth.connect(obd.address);
      setConnectionState('connected');
      Alert.alert('Connected', `Connected to ${obd.name}`);
    } catch (err: any) {
      setConnectionState('error');
      Alert.alert('Connection Failed', err?.message || 'Could not connect to ELM327.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.brand}>AutoDiagnose</Text>
        </View>
        <Text style={styles.title}>Vehicle Dashboard</Text>

        <GlassCard style={styles.connectionCard}>
          <Text style={styles.connectedText}>
            ● {connectionState === 'connected' ? 'Connected (ELM327)' : connectionState.toUpperCase()}
          </Text>
          <Text style={styles.vehicleName}>
            {vehicle.year} {vehicle.make} {vehicle.model}
          </Text>
          <Text style={styles.vin}>VIN: {vehicle.vin}</Text>
          <Pressable onPress={handleBluetoothConnect} style={styles.btButton}>
            <Text style={styles.btButtonText}>Connect ELM327 (Bluetooth)</Text>
          </Pressable>
        </GlassCard>

        <HealthScoreGauge score={healthScore} />

        <Text style={styles.sectionTitle}>Live Telemetry</Text>
        <View style={styles.grid}>
          {sensors.map((sensor) => (
            <SensorCard key={sensor.id} sensor={sensor} />
          ))}
        </View>

        <View style={styles.scanBtnWrapper}>
          <GradientButton title="Quick Scan (Check DTCs)" onPress={() => router.push('/dtc')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.primaryBg },
  container: { padding: Spacing.screenPadding, gap: Spacing.cardGap },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: Colors.primaryAccent, fontSize: 16, fontWeight: '700' },
  demoBadge: { color: Colors.warning, fontSize: 11, fontWeight: '700' },
  title: { ...Typography.screenTitle, color: Colors.primaryText },
  connectionCard: { gap: 4 },
  connectedText: { color: Colors.healthy, fontSize: 13, fontWeight: '600' },
  vehicleName: { color: Colors.primaryText, fontSize: 17, fontWeight: '600' },
  vin: { color: Colors.secondaryText, fontSize: 12 },
  sectionTitle: { ...Typography.cardHeading, color: Colors.primaryText, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  scanBtnWrapper: { marginTop: 8, marginBottom: 16 },
  btButton: {
    marginTop: 8,
    backgroundColor: Colors.secondarySurface,
    borderColor: Colors.primaryAccent,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  btButtonText: { color: Colors.primaryAccent, fontSize: 13, fontWeight: '700' },
});
