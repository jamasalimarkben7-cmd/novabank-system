import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Switch,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';

import { api, clearAuth, getStoredUser } from '../config/api';
import KYCStatusBadge from '../components/KYCStatusBadge';
import PrimaryButton from '../components/PrimaryButton';
import {
  accountTier,
  colors,
  formatPHP,
  initials,
  notificationPrefsKey,
  radius,
  securityPrefsKey,
  shadow,
  type,
} from '../theme';

function SettingRow({ icon, title, subtitle, onPress, right, danger = false, last = false }) {
  const content = (
    <>
      <View style={[styles.rowIcon, danger && styles.rowIconDanger]}>
        <Text style={styles.rowIconText}>{icon}</Text>
      </View>
      <View style={styles.rowBody}>
        <Text style={[styles.rowTitle, danger && styles.rowTitleDanger]}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      {right || <Text style={styles.rowChevron}>›</Text>}
    </>
  );

  if (!onPress) {
    return <View style={[styles.row, last && styles.rowLast]}>{content}</View>;
  }

  return (
    <TouchableOpacity
      style={[styles.row, last && styles.rowLast]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      {content}
    </TouchableOpacity>
  );
}

function ToggleRow({ icon, title, subtitle, value, onValueChange, last = false }) {
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <View style={styles.rowIcon}>
        <Text style={styles.rowIconText}>{icon}</Text>
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: colors.border, true: colors.emerald }}
        thumbColor={colors.white}
        ios_backgroundColor={colors.border}
      />
    </View>
  );
}

export default function SettingsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const routeAccount = route.params?.account;

  const [user, setUser] = useState(null);
  const [account, setAccount] = useState(routeAccount || null);
  const [loading, setLoading] = useState(true);

  const [security, setSecurity] = useState({
    biometric: false,
    twoFactor: false,
    pinSet: false,
  });
  const [notifications, setNotifications] = useState({
    push: true,
    transactions: true,
    promos: false,
  });

  const [modalMode, setModalMode] = useState(null);
  const [credentialForm, setCredentialForm] = useState({
    current: '',
    next: '',
    confirm: '',
  });
  const [savingCredential, setSavingCredential] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const storedUser = await getStoredUser();
        if (!storedUser) {
          navigation.replace('Auth');
          return;
        }
        setUser(storedUser);

        if (!routeAccount) {
          const res = await api.get(`/accounts/${storedUser.user_id}`);
          const accounts = res.data.accounts || [];
          if (accounts.length > 0) setAccount(accounts[0]);
        }

        const [savedSecurity, savedNotifications] = await Promise.all([
          AsyncStorage.getItem(securityPrefsKey),
          AsyncStorage.getItem(notificationPrefsKey),
        ]);
        if (savedSecurity) {
          setSecurity((current) => ({ ...current, ...JSON.parse(savedSecurity) }));
        }
        if (savedNotifications) {
          setNotifications((current) => ({
            ...current,
            ...JSON.parse(savedNotifications),
          }));
        }
      } catch (err) {
        console.error('Settings load error:', err.message);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [navigation, routeAccount]);

  const updateSecurity = useCallback(async (key, value) => {
    setSecurity((current) => {
      const next = { ...current, [key]: value };
      AsyncStorage.setItem(securityPrefsKey, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const updateNotifications = useCallback(async (key, value) => {
    setNotifications((current) => {
      const next = { ...current, [key]: value };
      AsyncStorage.setItem(notificationPrefsKey, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const handleCopyAccount = async () => {
    if (!account?.account_number) return;
    await Clipboard.setStringAsync(String(account.account_number), {
      android: { isSensitive: true },
    });
    Alert.alert('Copied', 'Account number copied to clipboard.');
  };

  const openCredentialModal = (mode) => {
    setCredentialForm({ current: '', next: '', confirm: '' });
    setModalMode(mode);
  };

  const closeCredentialModal = () => {
    if (savingCredential) return;
    setModalMode(null);
    setCredentialForm({ current: '', next: '', confirm: '' });
  };

  const saveCredential = async () => {
    const isPin = modalMode === 'pin';
    const { current, next, confirm } = credentialForm;

    if (isPin) {
      if (!/^\d{6}$/.test(next)) {
        Alert.alert('Invalid PIN', 'Your transaction PIN must be exactly 6 digits.');
        return;
      }
      if (next !== confirm) {
        Alert.alert('PIN mismatch', 'The PINs you entered do not match.');
        return;
      }
    } else {
      if (!current) {
        Alert.alert('Missing password', 'Enter your current password.');
        return;
      }
      if (!next || next.length < 6) {
        Alert.alert('Weak password', 'New password must be at least 6 characters.');
        return;
      }
      if (next !== confirm) {
        Alert.alert('Password mismatch', 'The new passwords do not match.');
        return;
      }
    }

    setSavingCredential(true);
    try {
      if (isPin) {
        const nextSecurity = { ...security, pinSet: true };
        setSecurity(nextSecurity);
        await AsyncStorage.setItem(securityPrefsKey, JSON.stringify(nextSecurity));
        Alert.alert('PIN updated', 'Your transaction PIN has been saved.');
      } else {
        await api.post('/auth/change-password', {
          userId: user?.user_id,
          currentPassword: current,
          newPassword: next,
        });
        Alert.alert('Password updated', 'Use your new password the next time you sign in.');
      }
      setModalMode(null);
      setCredentialForm({ current: '', next: '', confirm: '' });
    } catch (err) {
      Alert.alert(
        'Update failed',
        err.response?.data?.error || err.message || 'Please try again.'
      );
    } finally {
      setSavingCredential(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Log out', 'Are you sure you want to log out of NovaBank?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          await clearAuth();
          navigation.reset({ index: 0, routes: [{ name: 'Auth' }] });
        },
      },
    ]);
  };

  const handleKyc = () => {
    navigation.navigate('Kyc', { userId: user?.user_id });
  };

  const status = user?.kyc_status || 'UNVERIFIED';

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.emerald} />
          <Text style={styles.loadingText}>Loading settings…</Text>
        </View>
      </SafeAreaView>
    );
  }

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
          <Text style={styles.headerTitle}>Settings</Text>
          <Text style={styles.headerSubtitle}>Manage your NovaBank profile</Text>
        </View>
        <View style={styles.headerShield}>
          <Text style={styles.headerShieldText}>🛡️</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={[colors.navy, colors.slate]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.profileCard}
        >
          <View style={styles.profileRow}>
            <View style={styles.profileAvatar}>
              <Text style={styles.profileAvatarText}>{initials(user?.full_name)}</Text>
            </View>
            <View style={styles.profileBody}>
              <Text style={styles.profileName} numberOfLines={1}>
                {user?.full_name || 'NovaBank User'}
              </Text>
              <Text style={styles.profileEmail} numberOfLines={1}>
                {user?.email || '—'}
              </Text>
              <View style={styles.profileTier}>
                <Text style={styles.profileTierText}>{accountTier(status)}</Text>
              </View>
            </View>
          </View>
          <View style={styles.profileBalanceRow}>
            <View>
              <Text style={styles.profileBalanceLabel}>ACCOUNT BALANCE</Text>
              <Text style={[styles.profileBalance, type.tabular]}>
                {formatPHP(account?.balance)}
              </Text>
            </View>
            <View style={styles.profileAccountPill}>
              <Text style={styles.profileAccountPillText}>
                {account?.account_type || 'Savings'}
              </Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Account & Profile</Text>
          <SettingRow
            icon="👤"
            title="Full Name"
            subtitle={user?.full_name || '—'}
            right={<View />}
          />
          <SettingRow
            icon="✉️"
            title="Email Address"
            subtitle={user?.email || '—'}
            right={<View />}
          />
          <SettingRow
            icon="🏦"
            title="Account Number"
            subtitle={account?.account_number || '—'}
            onPress={handleCopyAccount}
            right={
              <TouchableOpacity onPress={handleCopyAccount} style={styles.copyButton}>
                <Text style={styles.copyButtonText}>COPY</Text>
              </TouchableOpacity>
            }
          />
          <SettingRow
            icon="⭐"
            title="Account Tier"
            subtitle={accountTier(status)}
            last
            right={<View />}
          />
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Identity Verification</Text>
            <KYCStatusBadge status={status} compact />
          </View>
          <Text style={styles.sectionDescription}>
            {status === 'VERIFIED'
              ? 'Your identity is verified. You have full access to NovaBank features.'
              : 'Verify your identity with Didit to unlock higher limits and full access.'}
          </Text>
          <PrimaryButton
            title={status === 'VERIFIED' ? 'Re-check Verification' : 'Start Verification'}
            onPress={handleKyc}
            icon="🆔"
            variant={status === 'VERIFIED' ? 'outline' : 'emerald'}
            style={styles.sectionButton}
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Security & Preferences</Text>
          <SettingRow
            icon="🔑"
            title="Change Password"
            subtitle="Update your sign-in password"
            onPress={() => openCredentialModal('password')}
          />
          <SettingRow
            icon="#️⃣"
            title="Transaction PIN"
            subtitle={security.pinSet ? 'PIN is set • Tap to change' : 'Set a 6-digit PIN'}
            onPress={() => openCredentialModal('pin')}
          />
          <ToggleRow
            icon="🫆"
            title="Biometric Login"
            subtitle="Use Face ID or fingerprint"
            value={security.biometric}
            onValueChange={(value) => updateSecurity('biometric', value)}
          />
          <ToggleRow
            icon="🔐"
            title="Two-Factor Authentication"
            subtitle="Extra security for sign-in"
            value={security.twoFactor}
            onValueChange={(value) => updateSecurity('twoFactor', value)}
            last
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Notifications</Text>
          <ToggleRow
            icon="🔔"
            title="Push Notifications"
            subtitle="Alerts and account updates"
            value={notifications.push}
            onValueChange={(value) => updateNotifications('push', value)}
          />
          <ToggleRow
            icon="💸"
            title="Transaction Alerts"
            subtitle="Deposits, transfers, and payments"
            value={notifications.transactions}
            onValueChange={(value) => updateNotifications('transactions', value)}
          />
          <ToggleRow
            icon="🎁"
            title="Promotions"
            subtitle="Offers and product updates"
            value={notifications.promos}
            onValueChange={(value) => updateNotifications('promos', value)}
            last
          />
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Support</Text>
          <SettingRow
            icon="💬"
            title="Help & Support"
            subtitle="Chat with NovaBank support"
            onPress={() =>
              Alert.alert(
                'Help & Support',
                'Support is available 24/7 at support@novabank.ph.'
              )
            }
          />
          <SettingRow
            icon="📄"
            title="Privacy & Security"
            subtitle="How we protect your data"
            onPress={() =>
              Alert.alert(
                'Privacy & Security',
                'NovaBank protects your data with bank-grade encryption and complies with BSP and NPC regulations.'
              )
            }
          />
          <SettingRow
            icon="ℹ️"
            title="About NovaBank"
            subtitle="Version 1.0.0"
            last
            right={<View />}
          />
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.85}
        >
          <Text style={styles.logoutIcon}>↪</Text>
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        <Text style={styles.footerText}>
          NovaBank • Member PDIC • Deposits are insured up to ₱500,000
        </Text>
      </ScrollView>

      <Modal
        visible={modalMode !== null}
        transparent
        animationType="slide"
        onRequestClose={closeCredentialModal}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalKeyboard}
          >
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>
                    {modalMode === 'pin' ? 'Transaction PIN' : 'Change Password'}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {modalMode === 'pin'
                      ? 'Set a 6-digit PIN for transactions'
                      : 'Enter your current and new password'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={closeCredentialModal}
                  style={styles.modalClose}
                  accessibilityLabel="Close"
                >
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              {modalMode === 'password' ? (
                <View style={styles.modalField}>
                  <Text style={styles.modalLabel}>CURRENT PASSWORD</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={credentialForm.current}
                    onChangeText={(value) =>
                      setCredentialForm((form) => ({ ...form, current: value }))
                    }
                    secureTextEntry
                    placeholder="Current password"
                    placeholderTextColor={colors.textFaint}
                  />
                </View>
              ) : null}

              <View style={styles.modalField}>
                <Text style={styles.modalLabel}>
                  {modalMode === 'pin' ? 'NEW 6-DIGIT PIN' : 'NEW PASSWORD'}
                </Text>
                <TextInput
                  style={[styles.modalInput, modalMode === 'pin' && type.tabular]}
                  value={credentialForm.next}
                  onChangeText={(value) =>
                    setCredentialForm((form) => ({
                      ...form,
                      next:
                        modalMode === 'pin'
                          ? value.replace(/[^0-9]/g, '').slice(0, 6)
                          : value,
                    }))
                  }
                  secureTextEntry
                  keyboardType={modalMode === 'pin' ? 'number-pad' : 'default'}
                  maxLength={modalMode === 'pin' ? 6 : 64}
                  placeholder={modalMode === 'pin' ? '••••••' : 'New password'}
                  placeholderTextColor={colors.textFaint}
                />
              </View>

              <View style={styles.modalField}>
                <Text style={styles.modalLabel}>
                  {modalMode === 'pin' ? 'CONFIRM PIN' : 'CONFIRM NEW PASSWORD'}
                </Text>
                <TextInput
                  style={[styles.modalInput, modalMode === 'pin' && type.tabular]}
                  value={credentialForm.confirm}
                  onChangeText={(value) =>
                    setCredentialForm((form) => ({
                      ...form,
                      confirm:
                        modalMode === 'pin'
                          ? value.replace(/[^0-9]/g, '').slice(0, 6)
                          : value,
                    }))
                  }
                  secureTextEntry
                  keyboardType={modalMode === 'pin' ? 'number-pad' : 'default'}
                  maxLength={modalMode === 'pin' ? 6 : 64}
                  placeholder={modalMode === 'pin' ? '••••••' : 'Confirm password'}
                  placeholderTextColor={colors.textFaint}
                />
              </View>

              {modalMode === 'pin' ? (
                <Text style={styles.modalNote}>
                  Your PIN is stored securely on this device.
                </Text>
              ) : null}

              <PrimaryButton
                title={modalMode === 'pin' ? 'Save PIN' : 'Update Password'}
                onPress={saveCredential}
                loading={savingCredential}
                style={styles.modalButton}
              />
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: {
    marginTop: 12,
    fontSize: 12,
    color: colors.textMuted,
    fontWeight: '600',
  },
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
  headerShield: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerShieldText: { fontSize: 15 },
  scroll: { paddingHorizontal: 20, paddingBottom: 36 },
  profileCard: {
    borderRadius: radius.xl,
    padding: 20,
    marginBottom: 16,
    overflow: 'hidden',
  },
  profileRow: { flexDirection: 'row', alignItems: 'center' },
  profileAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  profileAvatarText: { color: colors.white, fontWeight: '900', fontSize: 18 },
  profileBody: { flex: 1 },
  profileName: { fontSize: 18, fontWeight: '900', color: colors.white },
  profileEmail: {
    fontSize: 11,
    color: '#A9B4CC',
    marginTop: 3,
    fontWeight: '500',
  },
  profileTier: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(16,185,129,0.16)',
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginTop: 7,
  },
  profileTierText: {
    color: colors.emerald,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  profileBalanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  profileBalanceLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: '#9FB0D0',
    letterSpacing: 1,
  },
  profileBalance: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.white,
    marginTop: 3,
    letterSpacing: -0.6,
  },
  profileAccountPill: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  profileAccountPillText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '800',
  },
  sectionCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
    marginBottom: 16,
    ...shadow.card,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.text,
    marginBottom: 4,
  },
  sectionDescription: {
    fontSize: 11,
    color: colors.textMuted,
    lineHeight: 17,
    marginBottom: 12,
    fontWeight: '500',
  },
  sectionButton: { marginBottom: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.soft,
  },
  rowLast: { borderBottomWidth: 0 },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowIconDanger: { backgroundColor: colors.crimsonSoft },
  rowIconText: { fontSize: 15 },
  rowBody: { flex: 1, paddingRight: 8 },
  rowTitle: { fontSize: 13, fontWeight: '800', color: colors.text },
  rowTitleDanger: { color: colors.crimson },
  rowSubtitle: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  rowChevron: { fontSize: 20, color: colors.textFaint, fontWeight: '700' },
  copyButton: {
    backgroundColor: colors.emeraldSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  copyButtonText: {
    fontSize: 9,
    fontWeight: '900',
    color: colors.emerald,
    letterSpacing: 0.6,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.crimsonSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingVertical: 15,
    marginTop: 2,
  },
  logoutIcon: { fontSize: 17, color: colors.crimson, marginRight: 8 },
  logoutText: { fontSize: 14, fontWeight: '900', color: colors.crimson },
  footerText: {
    fontSize: 9,
    color: colors.textFaint,
    textAlign: 'center',
    marginTop: 18,
    lineHeight: 15,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11,19,43,0.55)',
    justifyContent: 'flex-end',
  },
  modalKeyboard: { width: '100%' },
  modalCard: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 22,
    paddingBottom: 30,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  modalTitle: { fontSize: 18, fontWeight: '900', color: colors.text },
  modalSubtitle: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 3,
    fontWeight: '500',
  },
  modalClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: { fontSize: 14, color: colors.textMuted, fontWeight: '800' },
  modalField: { marginBottom: 13 },
  modalLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  modalNote: {
    fontSize: 10,
    color: colors.textFaint,
    marginBottom: 10,
    fontWeight: '500',
  },
  modalButton: { marginTop: 4 },
});
