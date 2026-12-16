export const colors = {
  navy: '#0B132B',
  slate: '#1C2541',
  slateSoft: '#26314F',
  background: '#F6F8FC',
  card: '#FFFFFF',
  border: '#E2E8F0',
  emerald: '#10B981',
  emeraldSoft: '#ECFDF5',
  amber: '#F59E0B',
  amberSoft: '#FFFBEB',
  crimson: '#EF4444',
  crimsonSoft: '#FEF2F2',
  text: '#0F172A',
  textMuted: '#64748B',
  textFaint: '#94A3B8',
  white: '#FFFFFF',
  soft: '#F1F5F9',
  navyTint: '#EEF2FF',
  sky: '#38BDF8',
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const shadow = {
  card: {
    shadowColor: '#0B132B',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 4,
  },
  floating: {
    shadowColor: '#0B132B',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.18,
    shadowRadius: 28,
    elevation: 10,
  },
};

export const type = {
  tabular: { fontVariant: ['tabular-nums'] },
};

export function formatNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0.00';
  return number.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPHP(value, options = {}) {
  const { sign = '', hidden = false } = options;
  if (hidden) return '₱ ••••••';
  return `${sign}₱${formatNumber(value)}`;
}

export function initials(name) {
  const parts = String(name || 'NovaBank User')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'NB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function maskAccountNumber(accountNumber) {
  const raw = String(accountNumber || '');
  if (!raw) return '•••• •••• ••••';
  const digits = raw.replace(/\s+/g, '');
  if (digits.length <= 4) return `•••• ${digits}`;
  const last4 = digits.slice(-4);
  return `•••• •••• ${last4}`;
}

export function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();
  const time = date.toLocaleTimeString('en-PH', {
    hour: 'numeric',
    minute: '2-digit',
  });
  if (sameDay) return `Today • ${time}`;
  return `${date.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
  })} • ${time}`;
}

export function kycLabel(status) {
  switch (String(status || 'UNVERIFIED').toUpperCase()) {
    case 'VERIFIED':
      return 'Verified';
    case 'PENDING':
      return 'Pending review';
    case 'REJECTED':
      return 'Rejected';
    default:
      return 'Verify Identity';
  }
}

export function accountTier(status) {
  return String(status || '').toUpperCase() === 'VERIFIED'
    ? 'Tier 2 • Verified'
    : 'Tier 1 • Basic';
}

export const notificationPrefsKey = '@novabank:notificationPrefs';
export const securityPrefsKey = '@novabank:securityPrefs';
