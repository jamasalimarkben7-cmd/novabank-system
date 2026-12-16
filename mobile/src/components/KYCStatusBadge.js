import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import { colors, kycLabel, radius } from '../theme';

const STATUS_STYLES = {
  UNVERIFIED: {
    color: colors.amber,
    backgroundColor: colors.amberSoft,
  },
  PENDING: {
    color: colors.amber,
    backgroundColor: colors.amberSoft,
  },
  VERIFIED: {
    color: colors.emerald,
    backgroundColor: colors.emeraldSoft,
  },
  REJECTED: {
    color: colors.crimson,
    backgroundColor: colors.crimsonSoft,
  },
};

export default function KYCStatusBadge({ status, compact = false }) {
  const normalized = String(status || 'UNVERIFIED').toUpperCase();
  const palette = STATUS_STYLES[normalized] || STATUS_STYLES.UNVERIFIED;

  return (
    <View
      style={[
        styles.container,
        compact && styles.compact,
        { backgroundColor: palette.backgroundColor },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: palette.color }]} />
      <Text style={[styles.text, compact && styles.compactText, { color: palette.color }]}>
        {kycLabel(normalized)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  compact: { paddingHorizontal: 9, paddingVertical: 4 },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  text: { fontSize: 12, fontWeight: '800', letterSpacing: 0.2 },
  compactText: { fontSize: 11 },
});
