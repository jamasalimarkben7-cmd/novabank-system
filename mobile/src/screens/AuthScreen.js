import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Alert,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';

import { api, setAuthToken, setStoredUser } from '../config/api';
import InputField from '../components/InputField';
import PrimaryButton from '../components/PrimaryButton';
import { colors, radius, shadow } from '../theme';

export default function AuthScreen() {
  const navigation = useNavigation();
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
  });

  const handleAuth = async () => {
    setError('');
    if (!form.email.trim() || !form.password) {
      setError('Email and password are required.');
      return;
    }
    if (mode === 'register' && !form.full_name.trim()) {
      setError('Please enter your full name.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.post('/auth/login', {
          email: form.email.trim(),
          password_hash: form.password,
        });
        const { token, user } = res.data;
        await setAuthToken(token);
        await setStoredUser(user);
        navigation.replace('Dashboard');
      } else {
        await api.post('/auth/register', {
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          password_hash: form.password,
        });
        Alert.alert(
          'Account Created',
          'Your NovaBank account is ready. Sign in to get started.',
          [{ text: 'Sign In', onPress: () => setMode('login') }]
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.message ||
          'Authentication failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <LinearGradient
            colors={[colors.navy, colors.slate]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            <View style={styles.logoMark}>
              <Text style={styles.logoLetter}>N</Text>
            </View>
            <Text style={styles.brand}>NovaBank</Text>
            <Text style={styles.tagline}>Banking made simple.</Text>
            <View style={styles.heroPills}>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>🔒 BSP-regulated</Text>
              </View>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>⚡ Instant transfers</Text>
              </View>
            </View>
          </LinearGradient>

          <View style={styles.card}>
            <View style={styles.segmented}>
              <TouchableOpacity
                style={[
                  styles.segment,
                  mode === 'login' && styles.segmentActive,
                ]}
                onPress={() => {
                  setMode('login');
                  setError('');
                }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    mode === 'login' && styles.segmentTextActive,
                  ]}
                >
                  Sign In
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.segment,
                  mode === 'register' && styles.segmentActive,
                ]}
                onPress={() => {
                  setMode('register');
                  setError('');
                }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    mode === 'register' && styles.segmentTextActive,
                  ]}
                >
                  Create Account
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.cardTitle}>
              {mode === 'login' ? 'Welcome back' : 'Open your account'}
            </Text>
            <Text style={styles.cardSubtitle}>
              {mode === 'login'
                ? 'Sign in to access your money and cards.'
                : 'Join NovaBank in under a minute.'}
            </Text>

            {mode === 'register' ? (
              <InputField
                label="Full Name"
                placeholder="Juan Dela Cruz"
                value={form.full_name}
                onChangeText={(value) =>
                  setForm((current) => ({ ...current, full_name: value }))
                }
                icon="👤"
                autoCapitalize="words"
              />
            ) : null}

            <InputField
              label="Email Address"
              placeholder="juan@example.com"
              value={form.email}
              onChangeText={(value) =>
                setForm((current) => ({ ...current, email: value }))
              }
              icon="✉️"
              keyboardType="email-address"
            />
            <InputField
              label="Password"
              placeholder="••••••••"
              value={form.password}
              onChangeText={(value) =>
                setForm((current) => ({ ...current, password: value }))
              }
              secureTextEntry
              icon="🔒"
            />

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {mode === 'login' ? (
              <TouchableOpacity
                style={styles.forgotWrap}
                onPress={() =>
                  Alert.alert(
                    'Reset Password',
                    'Password reset will be available soon. Please contact support@novabank.ph for help.'
                  )
                }
              >
                <Text style={styles.forgotText}>Forgot password?</Text>
              </TouchableOpacity>
            ) : null}

            <PrimaryButton
              title={
                loading
                  ? 'Please wait…'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'
              }
              onPress={handleAuth}
              loading={loading}
              style={styles.submit}
            />

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>
                {mode === 'login'
                  ? "Don't have an account?"
                  : 'Already have an account?'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError('');
                }}
              >
                <Text style={styles.footerLink}>
                  {mode === 'login' ? ' Sign up' : ' Sign in'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.secureNote}>
              <Text style={styles.secureIcon}>🛡️</Text>
              <Text style={styles.secureText}>
                Protected by 256-bit encryption. We never share your data.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 30 },
  hero: {
    paddingTop: 38,
    paddingBottom: 70,
    paddingHorizontal: 24,
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    alignItems: 'center',
  },
  logoMark: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: colors.emerald,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: colors.emerald,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  logoLetter: {
    color: colors.white,
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -1,
  },
  brand: {
    fontSize: 30,
    fontWeight: '900',
    color: colors.white,
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 13,
    color: '#B7C2D9',
    marginTop: 5,
    fontWeight: '500',
  },
  heroPills: {
    flexDirection: 'row',
    marginTop: 18,
    gap: 8,
  },
  heroPill: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  heroPillText: { fontSize: 9, color: '#D5DEF0', fontWeight: '700' },
  card: {
    backgroundColor: colors.card,
    marginHorizontal: 20,
    marginTop: -42,
    borderRadius: radius.xl,
    padding: 22,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.soft,
    borderRadius: radius.pill,
    padding: 4,
    marginBottom: 22,
  },
  segment: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  segmentActive: {
    backgroundColor: colors.navy,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textMuted,
  },
  segmentTextActive: { color: colors.white },
  cardTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.4,
  },
  cardSubtitle: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
    marginBottom: 20,
    fontWeight: '500',
  },
  errorBox: {
    backgroundColor: colors.crimsonSoft,
    borderRadius: radius.sm,
    padding: 10,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: colors.crimson,
  },
  errorText: {
    color: colors.crimson,
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 16,
  },
  forgotWrap: { alignSelf: 'flex-end', marginBottom: 14, marginTop: -4 },
  forgotText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.navy,
  },
  submit: { marginTop: 4 },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
  },
  footerText: { fontSize: 11, color: colors.textMuted, fontWeight: '500' },
  footerLink: { fontSize: 11, color: colors.emerald, fontWeight: '900' },
  secureNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.soft,
  },
  secureIcon: { fontSize: 11, marginRight: 6 },
  secureText: {
    fontSize: 9,
    color: colors.textFaint,
    fontWeight: '600',
    textAlign: 'center',
  },
});
