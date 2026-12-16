import React from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';

import { colors, radius, type } from '../theme';

export default function InputField({
  value,
  onChangeText,
  label,
  placeholder,
  secureTextEntry = false,
  keyboardType,
  error,
  icon,
  autoCapitalize = 'none',
  autoCorrect = false,
  maxLength,
  editable = true,
  multiline = false,
  right,
  inputStyle,
}) {
  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.inputContainer, error && styles.errorContainer]}>
        {icon ? <Text style={styles.icon}>{icon}</Text> : null}
        <TextInput
          style={[
            styles.input,
            keyboardType === 'numeric' && type.tabular,
            multiline && styles.multiline,
            inputStyle,
          ]}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          placeholder={placeholder}
          placeholderTextColor={colors.textFaint}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          maxLength={maxLength}
          editable={editable}
          multiline={multiline}
        />
        {right}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 16 },
  label: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textMuted,
    marginBottom: 7,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    minHeight: 54,
  },
  errorContainer: { borderColor: colors.crimson },
  icon: { marginRight: 10, fontSize: 16, color: colors.textMuted },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    paddingVertical: 12,
  },
  multiline: { minHeight: 76, textAlignVertical: 'top' },
  errorText: {
    color: colors.crimson,
    fontSize: 12,
    marginTop: 5,
    marginLeft: 2,
    fontWeight: '600',
  },
});
