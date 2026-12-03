import React from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Typography } from '@/theme/tokens';
import { useDiagnosticStore } from '@/stores/useDiagnosticStore';
import { GlassCard } from '@/components/GlassCard';
import { GradientButton } from '@/components/GradientButton';

export default function SolutionsScreen() {
  const { dtcs, dtcCatalog, pairedAdapter, clearDtcWithConfirmation } = useDiagnosticStore();

  const handleClear = (code: string) => {
    const message = `Clearing ${code} sends OBD-II Mode 04 to reset the Check Engine Light, but does NOT repair the underlying fault. Continue?`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) {
        void clearDtcWithConfirmation(code);
      }
      return;
    }

    Alert.alert('Clear Trouble Code?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear Code', style: 'destructive', onPress: () => void clearDtcWithConfirmation(code) },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Recommended Solutions</Text>

        {dtcs.length === 0 ? (
          <>
            <GlassCard style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Active Faults to Repair</Text>
              <Text style={styles.emptyBody}>
                When a fault code is detected from your ELM327 Bluetooth adapter, step-by-step repair instructions and Mode 04 DTC reset controls appear here.
              </Text>
            </GlassCard>

            <Text style={styles.sectionTitle}>Quick Solution Guide (Dataset Reference)</Text>
            {dtcCatalog.slice(0, 6).map((item) => (
              <GlassCard key={item.code} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.code}>{item.code} – {item.sensor}</Text>
                  <Text style={styles.desc}>{item.description}</Text>
                </View>
                {item.recommended_actions.map((step, idx) => (
                  <Text key={step} style={styles.step}>
                    {idx + 1}. {step}
                  </Text>
                ))}
              </GlassCard>
            ))}
          </>
        ) : (
          dtcs.map((dtc) => (
            <GlassCard key={dtc.code} style={styles.card}>
              <Text style={styles.code}>{dtc.code} – Action Plan</Text>
              <Text style={styles.desc}>{dtc.title}</Text>
              <Text style={styles.adapterNote}>
                {pairedAdapter
                  ? `Connected to ${pairedAdapter.name} — clearing sends Mode 04`
                  : 'Offline — clears active fault state and updates history'}
              </Text>
              {dtc.recommendedActions.map((step, idx) => (
                <Text key={step} style={styles.step}>
                  {idx + 1}. {step}
                </Text>
              ))}
              <GradientButton
                title={`Clear ${dtc.code} & Mark Resolved`}
                onPress={() => handleClear(dtc.code)}
              />
            </GlassCard>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.primaryBg },
  container: { padding: Spacing.screenPadding, gap: Spacing.cardGap },
  title: { ...Typography.screenTitle, color: Colors.primaryText },
  emptyCard: { borderColor: Colors.healthy, gap: 6 },
  emptyTitle: { color: Colors.healthy, fontSize: 16, fontWeight: '700' },
  emptyBody: { color: Colors.secondaryText, fontSize: 14, lineHeight: 20 },
  sectionTitle: { ...Typography.cardHeading, color: Colors.primaryText, marginTop: 4 },
  card: { gap: 8 },
  rowBetween: { gap: 4 },
  code: { ...Typography.cardHeading, color: Colors.healthy },
  desc: { color: Colors.primaryAccent, fontSize: 13, fontWeight: '600' },
  adapterNote: { color: Colors.secondaryText, fontSize: 12 },
  step: { color: Colors.primaryText, fontSize: 14, lineHeight: 20 },
});
