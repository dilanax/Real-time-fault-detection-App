import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, Typography } from '@/theme/tokens';
import { useDiagnosticStore } from '@/stores/useDiagnosticStore';
import { GlassCard } from '@/components/GlassCard';

export default function HistoryScreen() {
  const { history, loadHistory } = useDiagnosticStore();

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Fault History</Text>
          <Pressable onPress={() => void loadHistory()} style={styles.refreshBtn}>
            <Text style={styles.refreshText}>Refresh</Text>
          </Pressable>
        </View>

        {history.length === 0 ? (
          <GlassCard style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No Scans Recorded Yet</Text>
            <Text style={styles.emptyBody}>
              Run a scan from the Home or Fault Analyzer screen to save vehicle diagnostic records to PostgreSQL and session history.
            </Text>
          </GlassCard>
        ) : (
          history.map((item) => {
            const isOpen = item.status === 'open';
            const dtcSummary =
              item.dtcs.length > 0
                ? item.dtcs.map((d) => `${d.code} (${d.title})`).join(', ')
                : 'No faults detected (Normal)';

            return (
              <GlassCard key={item.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.date}>{new Date(item.scannedAt).toLocaleString()}</Text>
                  <Text style={[styles.badge, { color: isOpen ? Colors.warning : Colors.healthy }]}>
                    {item.status.toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.vehicle}>
                  {item.vehicle} • Health: {item.healthScore}%
                </Text>
                <Text style={styles.vin}>VIN: {item.vin}</Text>
                <Text style={[styles.status, { color: item.dtcs.length > 0 ? Colors.warning : Colors.healthy }]}>
                  {dtcSummary}
                </Text>
              </GlassCard>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.primaryBg },
  container: { padding: Spacing.screenPadding, gap: Spacing.cardGap },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...Typography.screenTitle, color: Colors.primaryText },
  refreshBtn: {
    backgroundColor: Colors.secondarySurface,
    borderColor: Colors.primaryAccent,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  refreshText: { color: Colors.primaryAccent, fontSize: 12, fontWeight: '700' },
  emptyCard: { gap: 6 },
  emptyTitle: { color: Colors.primaryText, fontSize: 16, fontWeight: '600' },
  emptyBody: { color: Colors.secondaryText, fontSize: 14, lineHeight: 20 },
  card: { gap: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { color: Colors.secondaryText, fontSize: 12 },
  badge: { fontSize: 11, fontWeight: '700' },
  vehicle: { color: Colors.primaryText, fontSize: 16, fontWeight: '600', marginTop: 2 },
  vin: { color: Colors.secondaryText, fontSize: 12 },
  status: { fontSize: 13, fontWeight: '600', marginTop: 2 },
});
