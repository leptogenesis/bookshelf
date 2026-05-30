// src/components/theme.js
import { StyleSheet, useColorScheme } from 'react-native';

export const COLORS_LIGHT = {
  bg:           '#FFFFFF',
  bgSecondary:  '#F5F4F0',
  bgTertiary:   '#EDEDEA',
  text:         '#1A1A18',
  textSecondary:'#6B6A64',
  textTertiary: '#9B9A94',
  border:       'rgba(0,0,0,0.10)',
  borderStrong: 'rgba(0,0,0,0.18)',
  accent:       '#1A6FD4',
  accentBg:     '#EBF3FD',
  accentText:   '#0F4FA0',
  success:      '#1B8A54',
  successBg:    '#E8F7EF',
  warning:      '#A0640C',
  warningBg:    '#FDF3E3',
  danger:       '#C0392B',
  dangerBg:     '#FDECEA',
  card:         '#FFFFFF',
  shadow:       'rgba(0,0,0,0.06)',
};

export const COLORS_DARK = {
  bg:           '#141412',
  bgSecondary:  '#1E1E1B',
  bgTertiary:   '#272724',
  text:         '#E8E6DF',
  textSecondary:'#9E9C95',
  textTertiary: '#6B6A64',
  border:       'rgba(255,255,255,0.10)',
  borderStrong: 'rgba(255,255,255,0.18)',
  accent:       '#4A9FFF',
  accentBg:     '#0D2A4A',
  accentText:   '#7DC0FF',
  success:      '#4CAF83',
  successBg:    '#0B2D1E',
  warning:      '#E0A840',
  warningBg:    '#2D1F06',
  danger:       '#E06060',
  dangerBg:     '#2D0D0D',
  card:         '#1E1E1B',
  shadow:       'rgba(0,0,0,0.30)',
};

export const useTheme = () => {
  const scheme = useColorScheme();
  return scheme === 'dark' ? COLORS_DARK : COLORS_LIGHT;
};

export const typography = StyleSheet.create({
  h1:      { fontSize: 22, fontWeight: '600', letterSpacing: -0.3 },
  h2:      { fontSize: 18, fontWeight: '600', letterSpacing: -0.2 },
  h3:      { fontSize: 16, fontWeight: '500' },
  body:    { fontSize: 15, fontWeight: '400', lineHeight: 22 },
  caption: { fontSize: 13, fontWeight: '400', lineHeight: 18 },
  label:   { fontSize: 11, fontWeight: '500', letterSpacing: 0.4, textTransform: 'uppercase' },
  mono:    { fontSize: 13, fontFamily: 'monospace' },
});

export const spacing = {
  xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32,
};

export const radius = {
  sm: 6, md: 10, lg: 14, xl: 20, full: 999,
};
