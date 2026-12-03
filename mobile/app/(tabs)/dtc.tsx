import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Colors, Spacing, Typography } from '@/theme/tokens';
import { useDiagnosticStore } from '@/stores/useDiagnosticStore';
import { GlassCard } from '@/components/GlassCard';
import { GradientButton } from '@/components/GradientButton';

export default function DtcAnalyzerScreen() {
  const router = useRouter();
  const { dtcs, dtcCatalog, vehicle, isScanning, runDiagnosticScan } = useDiagnosticStore();
  const [search, setSearch] = useState('');
  const [selectedSensorFilter, setSelectedSensorFilter] = useState<string>('ALL');

  const sensorTabs = ['ALL', 'TPS', 'ECT', 'MAF', 'MAP', 'O2'];

  const filteredCatalog = useMemo(() => {
    const query = search.trim().toLowerCase();
    return dtcCatalog.filter((item) => {
      const sensorMatch =
        selectedSensorFilter === 'ALL' || item.sensor.toUpperCase() === selectedSensorFilter;
      const textMatch =
        !query ||
        item.code.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.sensor.toLowerCase().includes(query);
      return sensorMatch && textMatch;
    });
  }, [dtcCatalog, search, selectedSensorFilter]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Fault Analyzer</Text>
          <Pressable onPress={() => void runDiagnosticScan()} style={styles.rescanBtn}>
            <Text style={styles.rescanText}>{isScanning ? 'Scanning...' : 'Re-Scan ECU'}</Text>
          </Pressable>
        </View>

        <Text style={styles.vehicleSub}>
          Active Vehicle: {vehicle.make} {vehicle.model} ({vehicle.vin})
        </Text>

        {dtcs.length === 0 ? (
          <GlassCard style={styles.healthyCard}>
            <Text style={styles.healthyTitle}>Engine Condition: Normal</Text>
            <Text style={styles.healthyBody}>
              No active or pending OBD-II trouble codes detected right now. Connect your ELM327 Bluetooth adapter on Home and tap Re-Scan ECU to read vehicle fault codes.
            </Text>
          </GlassCard>
        ) : (
          dtcs.map((dtc) => (
            <View key={dtc.code} style={styles.dtcBlock}>
              <GlassCard style={styles.criticalHeader}>
                <View style={styles.rowBetween}>
                  <Text style={styles.code}>{dtc.code}</Text>
                  <Text style={styles.severity}>
                    {dtc.severity.toUpperCase()} • {dtc.source.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.dtcTitle}>{dtc.title}</Text>
                <Text style={styles.systemText}>System: {dtc.affectedSystem}</Text>
              </GlassCard>

              <GlassCard>
                <Text style={styles.cardHeading}>What Does This Mean?</Text>
                <Text style={styles.bodyText}>{dtc.driverMeaning}</Text>
              </GlassCard>

              <GlassCard>
                <Text style={styles.cardHeading}>Driver May Experience</Text>
                {dtc.symptoms.map((s) => (
                  <Text key={s} style={styles.bullet}>• {s}</Text>
                ))}
              </GlassCard>

              <GlassCard>
                <Text style={styles.cardHeading}>Possible Root Causes</Text>
                {dtc.possibleCauses.map((c) => (
                  <Text key={c.label} style={styles.bullet}>
                    {c.confirmed ? '✓ [Confirmed] ' : '• [Suspected] '}
                    {c.label}
                  </Text>
                ))}
              </GlassCard>

              <GradientButton
                title={`View ${dtc.code} Recommended Solutions`}
                onPress={() => router.push('/solutions')}
              />
            </View>
          ))
        )}

        <Text style={styles.sectionHeading}>
          Dataset DTC Reference ({filteredCatalog.length} codes)
        </Text>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search DTC code or symptom (e.g. P0118, MAF)..."
          placeholderTextColor={Colors.secondaryText}
          style={styles.searchInput}
        />

        <View style={styles.filterRow}>
          {sensorTabs.map((tab) => {
            const active = selectedSensorFilter === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => setSelectedSensorFilter(tab)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{tab}</Text>
              </Pressable>
            );
          })}
        </View>

        {filteredCatalog.map((item) => (
          <GlassCard key={item.code} style={styles.catalogCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.catalogCode}>{item.code}</Text>
              <Text style={styles.catalogSensor}>{item.sensor}</Text>
            </View>
            <Text style={styles.catalogDesc}>{item.description}</Text>
            <Text style={styles.catalogLabel}>Possible Causes:</Text>
            {item.possible_causes.map((cause) => (
              <Text key={cause} style={styles.catalogBullet}>• {cause}</Text>
            ))}
            <Text style={[styles.catalogLabel, { color: Colors.healthy }]}>Recommended Actions:</Text>
            {item.recommended_actions.map((action, idx) => (
              <Text key={action} style={styles.catalogBullet}>
                {idx + 1}. {action}
              </Text>
            ))}
          </GlassCard>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.primaryBg },
  container: { padding: Spacing.screenPadding, gap: Spacing.cardGap },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...Typography.screenTitle, color: Colors.primaryText },
  rescanBtn: {
    backgroundColor: Colors.secondarySurface,
    borderColor: Colors.primaryAccent,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  rescanText: { color: Colors.primaryAccent, fontSize: 12, fontWeight: '700' },
  vehicleSub: { color: Colors.secondaryText, fontSize: 12 },
  healthyCard: { borderColor: Colors.healthy, gap: 6 },
  healthyTitle: { color: Colors.healthy, fontSize: 17, fontWeight: '700' },
  healthyBody: { color: Colors.secondaryText, fontSize: 14, lineHeight: 20 },
  dtcBlock: { gap: 12 },
  criticalHeader: { borderColor: Colors.critical, gap: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { color: Colors.primaryText, fontSize: 22, fontWeight: '700' },
  severity: { color: Colors.critical, fontSize: 11, fontWeight: '700' },
  dtcTitle: { color: Colors.primaryText, fontSize: 15, fontWeight: '600', marginTop: 2 },
  systemText: { color: Colors.secondaryText, fontSize: 12 },
  cardHeading: { ...Typography.cardHeading, color: Colors.primaryAccent, marginBottom: 6 },
  bodyText: { ...Typography.body, color: Colors.primaryText, lineHeight: 22 },
  bullet: { color: Colors.secondaryText, fontSize: 14, marginVertical: 2 },
  sectionHeading: { ...Typography.cardHeading, color: Colors.primaryText, marginTop: 8 },
  searchInput: {
    backgroundColor: Colors.cardBg,
    borderColor: Colors.cardBorder,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: Colors.primaryText,
    fontSize: 14,
  },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: Colors.secondarySurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  filterChipActive: { borderColor: Colors.primaryAccent, backgroundColor: 'rgba(0, 217, 245, 0.16)' },
  filterText: { color: Colors.secondaryText, fontSize: 12, fontWeight: '600' },
  filterTextActive: { color: Colors.primaryAccent },
  catalogCard: { gap: 4 },
  catalogCode: { color: Colors.primaryAccent, fontSize: 16, fontWeight: '700' },
  catalogSensor: { color: Colors.warning, fontSize: 12, fontWeight: '700' },
  catalogDesc: { color: Colors.primaryText, fontSize: 14, fontWeight: '600', marginBottom: 4 },
  catalogLabel: { color: Colors.primaryAccent, fontSize: 12, fontWeight: '700', marginTop: 4 },
  catalogBullet: { color: Colors.secondaryText, fontSize: 13, lineHeight: 19 },
});
