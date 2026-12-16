import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Linking,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useNavigation, useRoute } from '@react-navigation/native';

import { api } from '../config/api';
import InputField from '../components/InputField';
import PrimaryButton from '../components/PrimaryButton';
import {
  colors,
  formatPHP,
  maskAccountNumber,
  radius,
  shadow,
  type,
} from '../theme';

const PRESETS = [500, 1000, 5000, 10000];

const CHANNELS = [
  {
    key: 'gcash',
    name: 'GCash',
    detail: 'Instant • via Xendit',
    icon: 'G',
    iconBackground: '#E8F0FF',
    iconColor: '#2563EB',
  },
  {
    key: 'maya',
    name: 'Maya',
    detail: 'Instant • via Xendit',
    icon: 'M',
    iconBackground: '#E7FBF1',
    iconColor: '#10B981',
  },
  {
    key: 'bank',
    name: 'BPI / UnionBank',
    detail: 'Online banking • via Xendit',
    icon: '🏦',
    iconBackground: '#EEF2FF',
    iconColor: colors.navy,
  },
];

export default function TransferScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { mode, account } = route.params || {};

  const isCashIn = mode === 'cashin';
  const [loading, setLoading] = useState(false);
  const [checkout, setCheckout] = useState(null);
  const [paymock, setPaymock] = useState(false);
  const [channel, setChannel] = useState('gcash');

  const [form, setForm] = useState({
    amount: '',
    recipient: '',
    description: '',
  });

  const amountNumeric = parseFloat(form.amount) || 0;
  const selectedChannel = CHANNELS.find((item) => item.key === channel) || CHANNELS[0];
  const fee = 0;

  const summary = useMemo(
    () => ({
      amount: amountNumeric,
      fee,
      total: amountNumeric + fee,
    }),
    [amountNumeric, fee]
  );

  const updateAmount = (value) => {
    const cleaned = String(value).replace(/[^0-9.]/g, '');
    setForm((current) => ({ ...current, amount: cleaned }));
    setCheckout(null);
    setPaymock(false);
  };

  const handleSubmit = async () => {
    if (!(amountNumeric > 0)) {
      Alert.alert('Enter an amount', 'Please enter an amount greater than zero.');
      return;
    }

    setLoading(true);
    try {
      if (isCashIn) {
        const res = await api.post('/payments/xendit/checkout', {
          accountId: account?.account_id,
          amount: amountNumeric,
          currency: 'PHP',
          description: `Online cash-in via ${selectedChannel.name} (Xendit)`,
        });
        const data = res.data;
        setCheckout(data);
        setPaymock(Boolean(data.mock));

        if (!data.mock) {
          const url = data.checkout_url;
          if (url) {
            Linking.openURL(url).catch((err) =>
              console.error('Failed to open Xendit URL:', err)
            );
            Alert.alert(
              'Checkout Ready',
              'Complete your payment in the Xendit checkout. Your NovaBank balance will update automatically.'
            );
          }
        }
      } else {
        const recipient = String(form.recipient || '').trim();
        if (!recipient) {
          throw new Error('Recipient account number is required.');
        }
        await api.post('/transactions/transfer', {
          from_account_id: account?.account_id,
          to_account_number: recipient,
          amount: amountNumeric,
          description: form.description || 'Fund transfer',
        });
        Alert.alert(
          'Transfer Successful',
          'Funds have been sent. Your balance and transaction history will refresh.',
          [{ text: 'Done', onPress: () => navigation.goBack() }]
        );
      }
    } catch (err) {
      Alert.alert(
        'Transaction Failed',
        err.response?.data?.error || err.message || 'Operation failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  const confirmSandboxPayment = async () => {
    if (!checkout) return;
    setLoading(true);
    try {
      await api.post('/payments/xendit/webhook', {
        accountId: account?.account_id,
        amount: checkout.amount || form.amount,
        gatewayRef: checkout.reference_no,
        description: 'Sandbox cash-in confirmation',
      });
      Alert.alert(
        'Cash-In Successful',
        'Your account has been credited via Xendit sandbox. Your balance is updated.',
        [{ text: 'Done', onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      Alert.alert(
        'Cash-In Failed',
        err.response?.data?.error || err.message || 'Failed to confirm payment.'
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
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            accessibilityLabel="Go back"
          >
            <Text style={styles.backIcon}>‹</Text>
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>
              {isCashIn ? 'Cash In' : 'Send Money'}
            </Text>
            <Text style={styles.headerSubtitle}>
              {isCashIn ? 'Top up via Xendit' : 'Transfer to a NovaBank account'}
            </Text>
          </View>
          <View style={styles.secureBadge}>
            <Text style={styles.secureIcon}>🔒</Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.accountStrip}>
            <View>
              <Text style={styles.accountStripLabel}>FROM ACCOUNT</Text>
              <Text style={styles.accountStripValue}>
                {account?.account_type || 'Savings'} •{' '}
                {maskAccountNumber(account?.account_number)}
              </Text>
            </View>
            <View style={styles.accountStripRight}>
              <Text style={styles.accountStripLabel}>BALANCE</Text>
              <Text style={[styles.accountStripBalance, type.tabular]}>
                {formatPHP(account?.balance)}
              </Text>
            </View>
          </View>

          <View style={styles.amountCard}>
            <Text style={styles.amountLabel}>
              {isCashIn ? 'Amount to add' : 'Amount to send'}
            </Text>
            <View style={styles.amountInputRow}>
              <Text style={styles.peso}>₱</Text>
              <TextInput
                style={[styles.amountInput, type.tabular]}
                value={form.amount}
                onChangeText={updateAmount}
                placeholder="0.00"
                placeholderTextColor={colors.textFaint}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.presetRow}>
              {PRESETS.map((preset) => {
                const active = Number(form.amount) === preset;
                return (
                  <TouchableOpacity
                    key={preset}
                    style={[styles.presetChip, active && styles.presetChipActive]}
                    onPress={() => updateAmount(String(preset))}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        active && styles.presetTextActive,
                        type.tabular,
                      ]}
                    >
                      ₱{preset.toLocaleString('en-PH')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {isCashIn ? (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Payment Channel</Text>
                <Text style={styles.sectionHint}>Powered by Xendit</Text>
              </View>
              <View style={styles.channelList}>
                {CHANNELS.map((item) => {
                  const active = item.key === channel;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={[styles.channelCard, active && styles.channelCardActive]}
                      onPress={() => setChannel(item.key)}
                      activeOpacity={0.85}
                    >
                      <View
                        style={[
                          styles.channelIcon,
                          { backgroundColor: item.iconBackground },
                        ]}
                      >
                        <Text style={[styles.channelGlyph, { color: item.iconColor }]}>
                          {item.icon}
                        </Text>
                      </View>
                      <View style={styles.channelBody}>
                        <Text style={styles.channelName}>{item.name}</Text>
                        <Text style={styles.channelDetail}>{item.detail}</Text>
                      </View>
                      <View
                        style={[styles.radio, active && styles.radioActive]}
                      >
                        {active ? <View style={styles.radioDot} /> : null}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.summaryCard}>
                <Text style={styles.summaryTitle}>Fee Breakdown</Text>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Cash-in amount</Text>
                  <Text style={[styles.summaryValue, type.tabular]}>
                    {formatPHP(summary.amount)}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Convenience fee</Text>
                  <Text style={[styles.summaryValue, type.tabular]}>
                    {formatPHP(summary.fee)}
                  </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryTotalLabel}>Total to pay</Text>
                  <Text style={[styles.summaryTotal, type.tabular]}>
                    {formatPHP(summary.total)}
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Recipient</Text>
              </View>
              <InputField
                label="Account Number"
                placeholder="10-digit account number"
                value={form.recipient}
                onChangeText={(value) =>
                  setForm((current) => ({
                    ...current,
                    recipient: value.replace(/[^0-9]/g, ''),
                  }))
                }
                keyboardType="numeric"
                icon="🏦"
                maxLength={20}
              />
              <InputField
                label="Note (optional)"
                placeholder="e.g. Share for dinner"
                value={form.description}
                onChangeText={(value) =>
                  setForm((current) => ({ ...current, description: value }))
                }
                icon="📝"
                autoCapitalize="sentences"
                maxLength={80}
              />

              <View style={styles.summaryCard}>
                <Text style={styles.summaryTitle}>Transfer Summary</Text>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Amount</Text>
                  <Text style={[styles.summaryValue, type.tabular]}>
                    {formatPHP(summary.amount)}
                  </Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Transfer fee</Text>
                  <Text style={[styles.summaryValue, type.tabular]}>
                    {formatPHP(summary.fee)}
                  </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryTotalLabel}>Total debit</Text>
                  <Text style={[styles.summaryTotal, type.tabular]}>
                    {formatPHP(summary.total)}
                  </Text>
                </View>
              </View>
            </>
          )}

          {isCashIn && paymock && checkout ? (
            <View style={styles.sandboxCard}>
              <View style={styles.sandboxHeader}>
                <View style={styles.sandboxDot} />
                <Text style={styles.sandboxTitle}>Sandbox Checkout</Text>
              </View>
              <Text style={styles.sandboxText}>
                Xendit is running in demo mode. Confirm below to credit your account
                immediately.
              </Text>
              <View style={styles.sandboxReference}>
                <Text style={styles.sandboxRefLabel}>REFERENCE</Text>
                <Text style={styles.sandboxRefValue}>{checkout.reference_no}</Text>
              </View>
              <PrimaryButton
                title="Confirm Sandbox Payment"
                onPress={confirmSandboxPayment}
                loading={loading}
                icon="✅"
                variant="emerald"
              />
            </View>
          ) : null}

          <PrimaryButton
            title={
              loading
                ? 'Processing…'
                : isCashIn
                  ? `Continue with ${selectedChannel.name}`
                  : 'Send Money'
            }
            onPress={handleSubmit}
            loading={loading}
            icon={isCashIn ? '→' : '↗'}
            style={styles.submitButton}
          />

          <View style={styles.securityNote}>
            <Text style={styles.securityIcon}>🛡️</Text>
            <Text style={styles.securityText}>
              Secured by Xendit • PCI-DSS compliant • Bank-grade encryption
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
    backgroundColor: colors.background,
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
  secureBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secureIcon: { fontSize: 14 },
  scroll: { paddingHorizontal: 20, paddingBottom: 36 },
  accountStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 16,
  },
  accountStripLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: colors.textFaint,
    letterSpacing: 1,
  },
  accountStripValue: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  accountStripRight: { alignItems: 'flex-end' },
  accountStripBalance: {
    fontSize: 14,
    fontWeight: '900',
    color: colors.navy,
    marginTop: 3,
  },
  amountCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    marginBottom: 22,
    ...shadow.card,
  },
  amountLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  peso: {
    fontSize: 30,
    fontWeight: '900',
    color: colors.text,
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 38,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -1,
    paddingVertical: 0,
  },
  presetRow: { flexDirection: 'row', gap: 8 },
  presetChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.soft,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.soft,
  },
  presetChipActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy,
  },
  presetText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
  },
  presetTextActive: { color: colors.white },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 14, fontWeight: '900', color: colors.text },
  sectionHint: {
    fontSize: 10,
    color: colors.emerald,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  channelList: { marginBottom: 18 },
  channelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  channelCardActive: {
    borderColor: colors.navy,
    backgroundColor: '#F8FAFF',
  },
  channelIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  channelGlyph: { fontSize: 16, fontWeight: '900' },
  channelBody: { flex: 1 },
  channelName: { fontSize: 14, fontWeight: '800', color: colors.text },
  channelDetail: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: colors.navy },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.navy,
  },
  summaryCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    marginBottom: 20,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.text,
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
  },
  summaryLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  summaryValue: { fontSize: 13, color: colors.text, fontWeight: '800' },
  summaryDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 9,
  },
  summaryTotalLabel: { fontSize: 13, fontWeight: '900', color: colors.text },
  summaryTotal: { fontSize: 18, fontWeight: '900', color: colors.navy },
  sandboxCard: {
    backgroundColor: colors.amberSoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 18,
    marginBottom: 18,
  },
  sandboxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  sandboxDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.amber,
    marginRight: 7,
  },
  sandboxTitle: { fontSize: 13, fontWeight: '900', color: '#92400E' },
  sandboxText: {
    fontSize: 12,
    color: '#92400E',
    lineHeight: 18,
    marginBottom: 12,
  },
  sandboxReference: {
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderRadius: radius.sm,
    padding: 10,
    marginBottom: 12,
  },
  sandboxRefLabel: {
    fontSize: 8,
    fontWeight: '900',
    color: '#B45309',
    letterSpacing: 1,
  },
  sandboxRefValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#78350F',
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  submitButton: { marginTop: 2 },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    paddingHorizontal: 10,
  },
  securityIcon: { fontSize: 12, marginRight: 6 },
  securityText: {
    fontSize: 10,
    color: colors.textFaint,
    fontWeight: '600',
    textAlign: 'center',
  },
});
