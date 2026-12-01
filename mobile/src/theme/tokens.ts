export const Colors = {
  primaryBg: '#041019',
  cardBg: '#0B202E',
  secondarySurface: '#102A38',
  primaryAccent: '#00D9F5',
  secondaryAccent: '#0099E5',
  healthy: '#00F59B',
  warning: '#FFB800',
  critical: '#FF354D',
  primaryText: '#F4F7FA',
  secondaryText: '#94A9BA',
  cardBorder: '#1C4154',
  graphAccent: '#A855F7',
} as const;

export const Spacing = {
  screenPadding: 20,
  cardGap: 14,
  cardRadius: 20,
  buttonRadius: 24,
  minTouchTarget: 48,
} as const;

export const Typography = {
  mainHeading: { fontSize: 32, fontWeight: '700' as const },
  screenTitle: { fontSize: 22, fontWeight: '600' as const },
  cardHeading: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  supporting: { fontSize: 12, fontWeight: '400' as const },
} as const;
