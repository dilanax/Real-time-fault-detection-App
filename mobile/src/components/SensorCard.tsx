import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/theme/tokens';
import { SensorReading } from '@/types/diagnostic';
import { GlassCard } from './GlassCard';

interface SensorCardProps {
  sensor: SensorReading;
}

export const SensorCard: React.FC<SensorCardProps> = ({ sensor }) => {
  const statusColor =
    sensor.status === 'critical'
      ? Colors.critical
      : sensor.status === 'warning'
        ? Colors.warning
        : sensor.status === 'unavailable'
          ? Colors.secondaryText
          : Colors.healthy;

  return (
    <GlassCard style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>{sensor.shortName}</Text>
        <View style={[styles.dot, { backgroundColor: statusColor }]} />
      </View>
      <Text style={styles.value}>
        {sensor.value !== null ? `${sensor.value} ` : '-- '}
        <Text style={styles.unit}>{sensor.unit}</Text>
      </Text>
      <Text style={styles.range}>Range: {sensor.rangeLabel}</Text>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  card: { flex: 1, minWidth: '46%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  title: { color: Colors.secondaryText, fontSize: 13, fontWeight: '600' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  value: { color: Colors.primaryText, fontSize: 22, fontWeight: '700' },
  unit: { color: Colors.secondaryText, fontSize: 13, fontWeight: '400' },
  range: { color: Colors.secondaryText, fontSize: 11, marginTop: 4 },
});
