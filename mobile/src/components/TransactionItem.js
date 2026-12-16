import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

import { colors, formatDateTime, formatPHP, radius, type } from '../theme';

function resolveDirection(item, currentAccountId) {
  const isTransfer = item.txn_type === 'TRANSFER';
  const isOutgoing =
    item.type === 'TRANSFER_OUT' ||
    (isTransfer &&
      currentAccountId != null &&
      Number(item.from_account_id) === Number(currentAccountId) &&
      Number(item.to_account_id) !== Number(currentAccountId));
  const isCredit = !isOutgoing;
  return { isCredit, isTransfer };
}

function resolveCategory(item, isCredit, isTransfer) {
  const gateway = String(item.payment_gateway || '').toLowerCase();
  const description = String(item.description || '').toLowerCase();

  if (item.txn_type === 'DEPOSIT' || gateway.includes('xendit')) {
    return { icon: '↓', label: 'Cash In', tone: 'credit' };
  }
  if (isTransfer) {
    return {
      icon: isCredit ? '↙' : '↗',
      label: isCredit ? 'Money Received' : 'Transfer Sent',
      tone: isCredit ? 'credit' : 'debit',
    };
  }
  if (description.includes('bill')) {
    return { icon: '🧾', label: 'Bills Payment', tone: 'debit' };
  }
  return {
    icon: isCredit ? '+' : '−',
    label: item.txn_type || 'Transaction',
    tone: isCredit ? 'credit' : 'debit',
  };
}

function statusPalette(status) {
  const normalized = String(status || 'COMPLETED').toUpperCase();
  if (normalized === 'PENDING') {
    return { label: 'Pending', color: colors.amber, backgroundColor: colors.amberSoft };
  }
  if (normalized === 'FAILED' || normalized === 'REJECTED') {
    return { label: 'Failed', color: colors.crimson, backgroundColor: colors.crimsonSoft };
  }
  return { label: 'Completed', color: colors.emerald, backgroundColor: colors.emeraldSoft };
}

export default function TransactionItem({ item, currentAccountId, onPress }) {
  const { isCredit, isTransfer } = resolveDirection(item, currentAccountId);
  const category = resolveCategory(item, isCredit, isTransfer);
  const status = statusPalette(item.status);

  return (
    <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.8}>
      <View
        style={[
          styles.avatar,
          category.tone === 'credit' ? styles.avatarCredit : styles.avatarDebit,
        ]}
      >
        <Text style={styles.avatarIcon}>{category.icon}</Text>
      </View>

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {item.description || category.label}
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.subtitle} numberOfLines={1}>
            {category.label} • {formatDateTime(item.created_at)}
          </Text>
        </View>
        <View style={styles.pillRow}>
          <View style={[styles.statusPill, { backgroundColor: status.backgroundColor }]}>
            <View style={[styles.statusDot, { backgroundColor: status.color }]} />
            <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
          </View>
          <Text style={styles.reference} numberOfLines={1}>
            {item.reference_no}
          </Text>
        </View>
      </View>

      <View style={styles.amountContainer}>
        <Text
          style={[
            styles.amount,
            type.tabular,
            isCredit ? styles.credit : styles.debit,
          ]}
        >
          {formatPHP(item.amount, { sign: isCredit ? '+' : '−' })}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.card,
    padding: 14,
    borderRadius: radius.lg,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarCredit: { backgroundColor: colors.emeraldSoft },
  avatarDebit: { backgroundColor: colors.navyTint },
  avatarIcon: { fontSize: 18, fontWeight: '900', color: colors.navy },
  body: { flex: 1, paddingRight: 8 },
  title: { fontSize: 14, fontWeight: '800', color: colors.text },
  metaRow: { marginTop: 3 },
  subtitle: { fontSize: 11, color: colors.textMuted, fontWeight: '500' },
  pillRow: { flexDirection: 'row', alignItems: 'center', marginTop: 7 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill,
    marginRight: 8,
  },
  statusDot: { width: 5, height: 5, borderRadius: 3, marginRight: 4 },
  statusText: { fontSize: 9, fontWeight: '800', textTransform: 'uppercase' },
  reference: { fontSize: 9, color: colors.textFaint, fontWeight: '600', flexShrink: 1 },
  amountContainer: { alignItems: 'flex-end', paddingTop: 2 },
  amount: { fontSize: 14, fontWeight: '900', letterSpacing: -0.2 },
  credit: { color: colors.emerald },
  debit: { color: colors.crimson },
});
