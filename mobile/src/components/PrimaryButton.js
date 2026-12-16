import React from 'react';
import {
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { colors, radius } from '../theme';

const VARIANTS = {
  primary: {
    container: { backgroundColor: colors.navy },
    title: { color: colors.white },
    spinner: colors.white,
  },
  emerald: {
    container: { backgroundColor: colors.emerald },
    title: { color: colors.white },
    spinner: colors.white,
  },
  outline: {
    container: {
      backgroundColor: 'transparent',
      borderWidth: 1.5,
      borderColor: colors.navy,
    },
    title: { color: colors.navy },
    spinner: colors.navy,
  },
  danger: {
    container: { backgroundColor: colors.crimsonSoft },
    title: { color: colors.crimson },
    spinner: colors.crimson,
  },
  ghost: {
    container: { backgroundColor: colors.soft },
    title: { color: colors.navy },
    spinner: colors.navy,
  },
};

export default function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  outline = false,
  variant,
  icon,
  style,
  textStyle,
}) {
  const key = variant || (outline ? 'outline' : 'primary');
  const palette = VARIANTS[key] || VARIANTS.primary;

  return (
    <TouchableOpacity
      style={[
        styles.container,
        palette.container,
        (disabled || loading) && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.spinner} />
      ) : (
        <>
          {icon ? <Text style={styles.icon}>{icon}</Text> : null}
          <Text style={[styles.title, palette.title, textStyle]}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.md,
    paddingVertical: 15,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    minHeight: 52,
  },
  disabled: { opacity: 0.55 },
  title: { fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  icon: { fontSize: 17, marginRight: 8 },
});
