import React from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Typography } from '@/theme/tokens';
import { useDiagnosticStore } from '@/stores/useDiagnosticStore';
import { GlassCard } from '@/components/GlassCard';
import { GradientButton } from '@/components/GradientButton';

export default function SolutionsScreen() {
  const { dtcs, clearDtcWithConfirmation } = useDiagnosticStore();

  const handleClear = (code: string) => {
    Alert.alert(
      'Clear Trouble Code?',
      `Clearing ${code} resets the Check Engine Light, but does NOT repair the underlying fault. Continue?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear Code', style: 'destructive', onPress: () => clearDtcWithConfirmation(code) },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Recommended Actions</Text>
        {dtcs.map((dtc) => (
          <GlassCard key={dtc.code} style={styles.card}>
            <Text style={styles.code}>{dtc.code} – Action Plan</Text>
            {dtc.recommendedActions.map((step, idx) => (
              <Text key={step} style={styles.step}>
                {idx + 1}. {step}
              </Text>
            ))}
            <GradientButton title={`Clear ${dtc.code} & Re-scan`} onPress={() => handleClear(dtc.code)} />
          </GlassCard>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.primaryBg },
  container: { padding: Spacing.screenPadding, gap: Spacing.cardGap },
  title: { ...Typography.screenTitle, color: Colors.primaryText },
  card: { gap: 10 },
  code: { ...Typography.cardHeading, color: Colors.healthy },
  step: { color: Colors.primaryText, fontSize: 14, lineHeight: 20 },
});
