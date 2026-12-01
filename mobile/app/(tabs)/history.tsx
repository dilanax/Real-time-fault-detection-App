import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Typography } from '@/theme/tokens';
import { GlassCard } from '@/components/GlassCard';

export default function HistoryScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Fault History</Text>
        <GlassCard>
          <Text style={styles.date}>2026-12-01 • 15:10</Text>
          <Text style={styles.vehicle}>2022 Toyota Corolla • Health: 86%</Text>
          <Text style={styles.status}>Open Fault: P0101 (MAF Sensor)</Text>
        </GlassCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.primaryBg },
  container: { padding: Spacing.screenPadding, gap: Spacing.cardGap },
  title: { ...Typography.screenTitle, color: Colors.primaryText },
  date: { color: Colors.secondaryText, fontSize: 12 },
  vehicle: { color: Colors.primaryText, fontSize: 16, fontWeight: '600', marginVertical: 4 },
  status: { color: Colors.warning, fontSize: 13, fontWeight: '600' },
});
