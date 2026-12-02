import React from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Colors, Spacing } from '@/theme/tokens';

interface GradientButtonProps {
  title: string;
  onPress: () => void;
}

export const GradientButton: React.FC<GradientButtonProps> = ({ title, onPress }) => {
  const handlePress = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress();
  };

  return (
    <Pressable onPress={handlePress} style={({ pressed }) => [styles.wrapper, pressed && styles.pressed]}>
      <LinearGradient
        colors={[Colors.primaryAccent, Colors.secondaryAccent]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.gradient}
      >
        <Text style={styles.text}>{title}</Text>
      </LinearGradient>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: Spacing.buttonRadius,
    overflow: 'hidden',
    minHeight: Spacing.minTouchTarget,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.92,
  },
  gradient: {
    minHeight: Spacing.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  text: {
    color: Colors.primaryBg,
    fontSize: 16,
    fontWeight: '700',
  },
});
