import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { useNavigation, useFocusEffect } from '@react-navigation/native';

import { api, getStoredUser, setStoredUser } from '../config/api';
import KYCStatusBadge from '../components/KYCStatusBadge';
import TransactionItem from '../components/TransactionItem';
import {
  accountTier,
  colors,
  formatPHP,
  initials,
  maskAccountNumber,
  radius,
  shadow,
  type,
} from '../theme';

const QUICK_ACTIONS = [
  { key: 'cashin', label: 'Cash In', icon: '↓', background: colors.emeraldSoft, color: colors.emerald },
  { key: 'send', label: 'Send Money', icon: '↗', background: colors.navyTint, color: colors.navy },
  { key: 'bills', label: 'Pay Bills', icon: '🧾', background: colors.amberSoft, color: colors.amber },
  { key: 'qr', label: 'QR / Statement', icon: '▣', background: colors.soft, color: colors.slate },
];

export default function DashboardScreen() {
  const navigation = useNavigation();
  const [user, setUser] = useState(null);
  const [account, setAccount] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [balanceHidden, setBalanceHidden] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const storedUser = await getStoredUser();
      if (!storedUser) {
        navigation.replace('Auth');
        return;
      }
      setUser(storedUser);

      const res = await api.get(`/accounts/${storedUser.user_id}`);
      const accounts = res.data.accounts || [];
      if (accounts.length > 0) {
        setAccount(accounts[0]);
        const txRes = await api.get(`/transactions/${accounts[0].account_id}`);
        setTransactions(txRes.data.transactions || []);
      }
      setStoredUser(storedUser);
    } catch (err) {
      console.error('Dashboard load error:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleKycPress = () => {
    navigation.navigate('Kyc', { userId: user?.user_id });
  };

  const handleCashIn = () => {
    navigation.navigate('Transfer', { mode: 'cashin', account });
  };

  const handleTransfer = () => {
    navigation.navigate('Transfer', { mode: 'transfer', account });
  };

  const handleQuickAction = (key) => {
    if (key === 'cashin') return handleCashIn();
    if (key === 'send') return handleTransfer();
    if (key === 'bills') {
      return Alert.alert(
        'Pay Bills',
        'Bills payment is coming soon. For now, you can send funds directly to the biller.'
      );
    }
    return Alert.alert(
      'QR / Statement',
      'Your virtual account is ready for QR payments. A downloadable statement will be available soon.'
    );
  };

  const handleCopyAccount = async () => {
    if (!account?.account_number) return;
    await Clipboard.setStringAsync(String(account.account_number), {
      android: { isSensitive: true },
    });
    Alert.alert('Copied', 'Account number copied to clipboard.');
  };

  const handleSettings = () => {
    navigation.navigate('Settings', { account });
  };

  const handleNotifications = () => {
    const latest = transactions[0];
    Alert.alert(
      'Notifications',
      latest
        ? `Latest activity: ${latest.description || latest.txn_type} • ${formatPHP(
            latest.amount
          )}`
        : 'You are all caught up. No new notifications.'
    );
  };

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.emerald} />
          <Text style={styles.loadingText}>Loading your NovaBank account…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <LinearGradient
          colors={[colors.navy, colors.slate]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.header}>
            <View style={styles.identity}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials(user?.full_name)}</Text>
              </View>
              <View style={styles.greetingBlock}>
                <Text style={styles.greeting}>Good day,</Text>
                <Text style={styles.name} numberOfLines={1}>
                  {user?.full_name || 'NovaBank User'}
                </Text>
                <TouchableOpacity onPress={handleKycPress} activeOpacity={0.8}>
                  <View style={styles.kycPillWrap}>
                    <KYCStatusBadge
                      status={user?.kyc_status || 'UNVERIFIED'}
                      compact
                    />
                    <Text style={styles.kycChevron}>›</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={handleNotifications}
                style={styles.iconButton}
                accessibilityLabel="Notifications"
              >
                <Text style={styles.iconButtonText}>🔔</Text>
                <View style={styles.notificationDot} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSettings}
                style={styles.iconButton}
                accessibilityLabel="Settings"
              >
                <Text style={styles.iconButtonText}>⚙️</Text>
              </TouchableOpacity>
            </View>
          </View>

          <LinearGradient
            colors={[colors.slateSoft, colors.navy]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.card}
          >
            <View style={styles.cardGlow} />
            <View style={styles.cardTopRow}>
              <View>
                <Text style={styles.brand}>NovaBank</Text>
                <Text style={styles.cardType}>VIRTUAL DEBIT • PHP</Text>
              </View>
              <View style={styles.chip}>
                <View style={styles.chipLine} />
                <View style={styles.chipLine} />
              </View>
            </View>

            <View style={styles.balanceRow}>
              <View>
                <Text style={styles.balanceLabel}>Available Balance</Text>
                <Text
                  style={[
                    styles.balanceAmount,
                    type.tabular,
                    balanceHidden && styles.balanceHidden,
                  ]}
                  numberOfLines={1}
                >
                  {formatPHP(account?.balance, { hidden: balanceHidden })}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setBalanceHidden((current) => !current)}
                style={styles.eyeButton}
                accessibilityLabel={balanceHidden ? 'Show balance' : 'Hide balance'}
              >
                <Text style={styles.eyeIcon}>{balanceHidden ? '🙈' : '👁️'}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.cardBottomRow}>
              <TouchableOpacity
                onPress={handleCopyAccount}
                style={styles.accountCopy}
                activeOpacity={0.8}
              >
                <Text style={styles.accountNumber}>
                  {maskAccountNumber(account?.account_number)}
                </Text>
                <View style={styles.copyChip}>
                  <Text style={styles.copyText}>COPY</Text>
                </View>
              </TouchableOpacity>
              <View style={styles.cardMeta}>
                <Text style={styles.cardMetaLabel}>{accountTier(user?.kyc_status)}</Text>
                <Text style={styles.cardMetaValue}>{account?.account_type || 'Savings'}</Text>
              </View>
            </View>
          </LinearGradient>
        </LinearGradient>

        <View style={styles.quickCard}>
          <Text style={styles.quickTitle}>Quick Actions</Text>
          <View style={styles.actionsRow}>
            {QUICK_ACTIONS.map((action) => (
              <TouchableOpacity
                key={action.key}
                style={styles.action}
                onPress={() => handleQuickAction(action.key)}
                activeOpacity={0.8}
              >
                <View
                  style={[styles.actionIcon, { backgroundColor: action.background }]}
                >
                  <Text style={[styles.actionGlyph, { color: action.color }]}>
                    {action.icon}
                  </Text>
                </View>
                <Text style={styles.actionLabel} numberOfLines={2}>
                  {action.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Recent Transactions</Text>
              <Text style={styles.sectionSubtitle}>
                Your latest deposits, transfers, and payments
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                setRefreshing(true);
                loadData();
              }}
              style={styles.refreshBtn}
              accessibilityLabel="Refresh transactions"
            >
              <Text style={styles.refreshText}>↻</Text>
            </TouchableOpacity>
          </View>

          {transactions.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>💳</Text>
              <Text style={styles.emptyTitle}>No transactions yet</Text>
              <Text style={styles.emptyText}>
                Cash in or send money to see activity here.
              </Text>
            </View>
          ) : (
            <FlatList
              data={transactions}
              keyExtractor={(item) => String(item.transaction_id)}
              renderItem={({ item }) => (
                <TransactionItem
                  item={item}
                  currentAccountId={account?.account_id}
                />
              )}
              scrollEnabled={false}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  loadingText: {
    marginTop: 12,
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  scrollContent: { paddingBottom: 32 },
  hero: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 46,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 22,
  },
  identity: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: { color: colors.white, fontWeight: '900', fontSize: 15 },
  greetingBlock: { flex: 1 },
  greeting: { fontSize: 12, color: '#A9B4CC', fontWeight: '600' },
  name: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.white,
    letterSpacing: -0.3,
    marginTop: 1,
  },
  kycPillWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 7,
    alignSelf: 'flex-start',
  },
  kycChevron: {
    color: '#A9B4CC',
    fontSize: 18,
    marginLeft: 5,
    fontWeight: '700',
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  iconButtonText: { fontSize: 16 },
  notificationDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.crimson,
    borderWidth: 1.5,
    borderColor: colors.navy,
  },
  card: {
    borderRadius: radius.xl,
    padding: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    ...shadow.floating,
  },
  cardGlow: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(56,189,248,0.13)',
    top: -110,
    right: -60,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  brand: {
    color: colors.white,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  cardType: {
    color: '#9FB0D0',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.6,
    marginTop: 3,
  },
  chip: {
    width: 38,
    height: 28,
    borderRadius: 7,
    backgroundColor: 'rgba(226,232,240,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    paddingHorizontal: 7,
  },
  chipLine: {
    height: 1.5,
    backgroundColor: 'rgba(255,255,255,0.45)',
    marginVertical: 2.5,
    borderRadius: 2,
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 24,
  },
  balanceLabel: {
    color: '#9FB0D0',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  balanceAmount: {
    color: colors.white,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: -1,
    marginTop: 5,
  },
  balanceHidden: { fontSize: 27 },
  eyeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeIcon: { fontSize: 15 },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 24,
  },
  accountCopy: { flexDirection: 'row', alignItems: 'center' },
  accountNumber: {
    color: '#D5DEF0',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.2,
    fontVariant: ['tabular-nums'],
  },
  copyChip: {
    backgroundColor: 'rgba(16,185,129,0.18)',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginLeft: 9,
  },
  copyText: {
    color: colors.emerald,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  cardMeta: { alignItems: 'flex-end' },
  cardMetaLabel: { color: '#9FB0D0', fontSize: 9, fontWeight: '800' },
  cardMetaValue: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 2,
  },
  quickCard: {
    backgroundColor: colors.card,
    marginHorizontal: 20,
    marginTop: -26,
    borderRadius: radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.card,
  },
  quickTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.text,
    marginBottom: 14,
  },
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  action: { flex: 1, alignItems: 'center' },
  actionIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionGlyph: { fontSize: 20, fontWeight: '900' },
  actionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 13,
  },
  section: { marginHorizontal: 20, marginTop: 28 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 17, fontWeight: '900', color: colors.text },
  sectionSubtitle: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshText: { fontSize: 16, color: colors.navy, fontWeight: '900' },
  empty: {
    alignItems: 'center',
    paddingVertical: 34,
    paddingHorizontal: 20,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyIcon: { fontSize: 28, marginBottom: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '900', color: colors.text },
  emptyText: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
});
