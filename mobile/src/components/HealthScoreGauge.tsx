import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Colors } from '@/theme/tokens';

interface HealthScoreGaugeProps {
  score: number;
}

export const HealthScoreGauge: React.FC<HealthScoreGaugeProps> = ({ score }) => {
  const radius = 84;
  const strokeWidth = 14;
  const circumference = Math.PI * radius;
  const progress = Math.max(0, Math.min(100, score)) / 100;
  const strokeDashoffset = circumference * (1 - progress);

  const conditionLabel =
    score >= 80 ? 'Engine Condition: Normal' : score >= 50 ? 'Attention Needed' : 'Critical Fault Detected';
  const accentColor =
    score >= 80 ? Colors.healthy : score >= 50 ? Colors.warning : Colors.critical;
  const badgeBg =
    score >= 80
      ? 'rgba(0, 245, 155, 0.16)'
      : score >= 50
        ? 'rgba(255, 184, 0, 0.16)'
        : 'rgba(255, 53, 77, 0.16)';

  return (
    <View style={styles.container}>
      <Svg width={220} height={145} viewBox="0 0 220 145">
        <Defs>
          <LinearGradient id="healthGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={accentColor} />
            <Stop offset="100%" stopColor={Colors.primaryAccent} />
          </LinearGradient>
        </Defs>
        <Circle
          cx="110"
          cy="125"
          r={radius}
          stroke={Colors.secondarySurface}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          rotation="180"
          origin="110, 125"
          strokeLinecap="round"
        />
        <Circle
          cx="110"
          cy="125"
          r={radius}
          stroke="url(#healthGrad)"
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          rotation="180"
          origin="110, 125"
          strokeLinecap="round"
        />
      </Svg>
      <View style={styles.centerText}>
        <Text style={styles.label}>Vehicle Health Score</Text>
        <Text style={styles.score}>{score}%</Text>
        <View style={[styles.badge, { backgroundColor: badgeBg, borderColor: accentColor }]}>
          <Text style={[styles.badgeText, { color: accentColor }]}>{conditionLabel}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', marginVertical: 8 },
  centerText: { position: 'absolute', top: 56, alignItems: 'center' },
  label: { color: Colors.secondaryText, fontSize: 12 },
  score: { color: Colors.primaryText, fontSize: 34, fontWeight: '700', marginVertical: 2 },
  badge: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 12, fontWeight: '600' },
});
