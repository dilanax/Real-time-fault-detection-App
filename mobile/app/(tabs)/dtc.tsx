import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Typography } from '@/theme/tokens';
import { useDiagnosticStore } from '@/stores/useDiagnosticStore';
import { GlassCard } from '@/components/GlassCard';

export default function DtcAnalyzerScreen() {
  const { dtcs } = useDiagnosticStore();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Fault Analyzer</Text>
        {dtcs.map((dtc) => (
          <View key={dtc.code} style={styles.dtcBlock}>
            <GlassCard style={styles.criticalHeader}>
              <View style={styles.rowBetween}>
                <Text style={styles.code}>{dtc.code}</Text>
                <Text style={styles.severity}>{dtc.severity.toUpperCase()}</Text>
              </View>
              <Text style={styles.dtcTitle}>{dtc.title}</Text>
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
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.primaryBg },
  container: { padding: Spacing.screenPadding, gap: Spacing.cardGap },
  title: { ...Typography.screenTitle, color: Colors.primaryText },
  dtcBlock: { gap: 12 },
  criticalHeader: { borderColor: Colors.critical },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { color: Colors.primaryText, fontSize: 22, fontWeight: '700' },
  severity: { color: Colors.critical, fontSize: 12, fontWeight: '700' },
  dtcTitle: { color: Colors.secondaryText, fontSize: 14, marginTop: 4 },
  cardHeading: { ...Typography.cardHeading, color: Colors.primaryAccent, marginBottom: 6 },
  bodyText: { ...Typography.body, color: Colors.primaryText, lineHeight: 22 },
  bullet: { color: Colors.secondaryText, fontSize: 14, marginVertical: 2 },
});
