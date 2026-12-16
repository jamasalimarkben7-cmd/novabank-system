import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation, useRoute } from '@react-navigation/native';

import { api, getStoredUser, setStoredUser } from '../config/api';
import KYCStatusBadge from '../components/KYCStatusBadge';
import PrimaryButton from '../components/PrimaryButton';
import { colors, radius, shadow } from '../theme';

const STEPS = [
  {
    title: 'Start verification',
    detail: 'Create a secure Didit verification session.',
    icon: '1',
  },
  {
    title: 'Verify your identity',
    detail: 'Scan your ID and take a quick selfie.',
    icon: '2',
  },
  {
    title: 'Get verified',
    detail: 'Unlock higher limits and full banking features.',
    icon: '3',
  },
];

export default function KycScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { userId } = route.params || {};

  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);
  const [mock, setMock] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    let active = true;

    const startSession = async () => {
      if (!userId) {
        Alert.alert('Error', 'User ID is required.');
        navigation.goBack();
        return;
      }
      try {
        const stored = await getStoredUser();
        if (active) setUser(stored);

        const res = await api.post('/kyc/didit/session', { userId });
        if (!active) return;
        const data = res.data;
        setSession(data);
        setMock(Boolean(data.mock));
      } catch (err) {
        if (!active) return;
        Alert.alert(
          'Error',
          err.response?.data?.error || err.message || 'Failed to start KYC session.'
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    startSession();

    return () => {
      active = false;
    };
  }, [userId, navigation]);

  const openDidit = () => {
    const url = session?.session_url;
    if (!url) return;
    Linking.openURL(url).catch((err) =>
      console.error('Failed to open Didit URL:', err)
    );
  };

  const simulateApproval = async () => {
    setLoading(true);
    try {
      const res = await api.post('/kyc/didit/webhook', {
        userId,
        sessionId: session?.session_id,
        status: 'VERIFIED',
      });
      const updatedUser = res.data?.user;
      if (updatedUser) {
        const storedUser = await getStoredUser();
        const merged = { ...(storedUser || {}), ...updatedUser };
        await setStoredUser(merged);
        setUser(merged);
      }
      Alert.alert(
        'Identity Verified',
        'Your NovaBank account is now fully verified.',
        [{ text: 'Continue', onPress: () => navigation.navigate('Dashboard') }]
      );
    } catch (err) {
      Alert.alert(
        'Verification Failed',
        err.response?.data?.error || err.message || 'Failed to verify KYC.'
      );
    } finally {
      setLoading(false);
    }
  };

  const status = user?.kyc_status || session?.kyc_status || 'UNVERIFIED';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityLabel="Go back"
        >
          <Text style={styles.backIcon}>‹</Text>
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Verify Identity</Text>
          <Text style={styles.headerSubtitle}>Powered by Didit</Text>
        </View>
        <KYCStatusBadge status={status} compact />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.shieldWrap}>
            <Text style={styles.shieldIcon}>🛡️</Text>
          </View>
          <Text style={styles.heroTitle}>Complete your KYC</Text>
          <Text style={styles.heroSubtitle}>
            Verify once to unlock higher transaction limits, bank transfers, and
            full access to NovaBank.
          </Text>
        </View>

        <View style={styles.stepsCard}>
          {STEPS.map((step, index) => (
            <View key={step.title} style={styles.stepRow}>
              <View style={styles.stepLeft}>
                <View style={styles.stepCircle}>
                  <Text style={styles.stepNumber}>{step.icon}</Text>
                </View>
                {index < STEPS.length - 1 ? <View style={styles.stepLine} /> : null}
              </View>
              <View style={styles.stepBody}>
                <Text style={styles.stepTitle}>{step.title}</Text>
                <Text style={styles.stepDetail}>{step.detail}</Text>
              </View>
            </View>
          ))}
        </View>

        {loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={colors.emerald} />
            <Text style={styles.loadingText}>Preparing your secure session…</Text>
          </View>
        ) : (
          <View style={styles.actionCard}>
            {mock ? (
              <>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>Sandbox Mode</Text>
                  <Text style={styles.infoText}>
                    Didit is running in demo mode. Tap below to simulate a
                    successful identity verification.
                  </Text>
                </View>
                <PrimaryButton
                  title="Simulate Didit Approval"
                  onPress={simulateApproval}
                  loading={loading}
                  icon="✅"
                  variant="emerald"
                />
              </>
            ) : (
              <>
                <View style={styles.infoBox}>
                  <Text style={styles.infoLabel}>Didit Verification Session</Text>
                  <Text style={styles.infoText}>
                    Open the secure Didit flow in your browser. Once approved,
                    return here and refresh your status.
                  </Text>
                </View>
                <PrimaryButton
                  title="Open Didit Verification"
                  onPress={openDidit}
                  icon="🆔"
                />
                <View style={styles.divider}>
                  <View style={styles.line} />
                  <Text style={styles.dividerText}>OR</Text>
                  <View style={styles.line} />
                </View>
                <PrimaryButton
                  title="I Already Completed Verification"
                  onPress={() => navigation.navigate('Dashboard')}
                  variant="outline"
                />
              </>
            )}
            <Text style={styles.footnote}>
              Your data is encrypted and handled according to BSP and NPC privacy
              standards.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  backIcon: { fontSize: 28, color: colors.navy, lineHeight: 30, marginTop: -2 },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 19, fontWeight: '900', color: colors.text },
  headerSubtitle: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  scroll: { paddingHorizontal: 20, paddingBottom: 36 },
  heroCard: {
    backgroundColor: colors.navy,
    borderRadius: radius.xl,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    overflow: 'hidden',
  },
  shieldWrap: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(16,185,129,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  shieldIcon: { fontSize: 26 },
  heroTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.white,
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#B7C2D9',
    textAlign: 'center',
    lineHeight: 19,
  },
  stepsCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    marginBottom: 16,
    ...shadow.card,
  },
  stepRow: { flexDirection: 'row' },
  stepLeft: { alignItems: 'center', marginRight: 12 },
  stepCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumber: { fontSize: 12, fontWeight: '900', color: colors.emerald },
  stepLine: {
    width: 2,
    flex: 1,
    minHeight: 26,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  stepBody: { flex: 1, paddingBottom: 16 },
  stepTitle: { fontSize: 13, fontWeight: '900', color: colors.text },
  stepDetail: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 17,
    marginTop: 2,
  },
  loadingCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 30,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '600',
  },
  actionCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  infoBox: {
    backgroundColor: colors.amberSoft,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 14,
    borderLeftWidth: 3,
    borderLeftColor: colors.amber,
  },
  infoLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: '#92400E',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  infoText: { fontSize: 12, color: '#78350F', lineHeight: 18 },
  divider: { flexDirection: 'row', alignItems: 'center', marginVertical: 14 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: {
    fontSize: 10,
    color: colors.textFaint,
    fontWeight: '800',
    marginHorizontal: 10,
  },
  footnote: {
    fontSize: 10,
    color: colors.textFaint,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 14,
    fontWeight: '500',
  },
});
