import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {useTheme} from '../../../../theme';
import {Text} from '../../../../components/Text';
import {Icon} from '../../../../components/Icon';
import {DATE_FORMATS, DEFAULTS} from '../../../../constants/app.constants';
import {formatCurrency, formatDate} from '../../../../utils/helpers';
import {
  parsePaymentTimestamp,
  resolvePaymentLogInvoiceTransactionId,
  type UnifiedPaymentLog,
} from '../../../../services/api/paymentLogs';

interface PaymentLogCardProps {
  item: UnifiedPaymentLog;
  serialNumber: number;
  onDownloadInvoice?: (item: UnifiedPaymentLog) => void;
  downloadingId?: string | null;
}

const displayValue = (value: string | number | null | undefined): string => {
  if (value == null || value === '') {
    return '—';
  }
  return String(value);
};

const formatAmount = (amount: number | null | undefined): string => {
  if (amount == null) {
    return '—';
  }
  try {
    return formatCurrency(amount, 'INR');
  } catch {
    return `${DEFAULTS.CURRENCY}${amount}`;
  }
};

const formatPaymentDate = (createdAt: string | number): string => {
  const ts = parsePaymentTimestamp(createdAt);
  if (!ts) {
    return '—';
  }
  return formatDate(new Date(ts), DATE_FORMATS.DISPLAY_DATE_TIME);
};

const kindLabel = (kind: UnifiedPaymentLog['kind']): string => {
  switch (kind) {
    case 'KUNDALI':
      return 'Kundali report';
    case 'PUJA':
      return 'Puja';
    case 'RECHARGE':
      return 'Recharge';
    default:
      return 'Service';
  }
};

const kindIcon = (kind: UnifiedPaymentLog['kind']): string => {
  switch (kind) {
    case 'PUJA':
      return 'local-fire-department';
    case 'KUNDALI':
      return 'description';
    case 'RECHARGE':
      return 'account-balance-wallet';
    default:
      return 'miscellaneous-services';
  }
};

const downloadKey = (item: UnifiedPaymentLog): string =>
  `${item.rawSource}-${item.id}`;

export const PaymentLogCard: React.FC<PaymentLogCardProps> = ({
  item,
  serialNumber,
  onDownloadInvoice,
  downloadingId,
}) => {
  const {colors} = useTheme();

  const isRecharge = item.kind === 'RECHARGE';
  const isDownloading = downloadingId === downloadKey(item);
  const downloadDisabled = downloadingId != null;

  if (item.kind === 'KUNDALI') {
    const r = item.report;
    const value = displayValue(r?.paymentStatus);
    const color =
      value === 'SUCCESS'
        ? colors.success.main
        : value === 'FAILED'
        ? colors.error.main
        : value === 'PENDING'
        ? colors.warning.main
        : colors.text.secondary;
    const paid =
      value === 'SUCCESS' ? r?.payableAmount ?? r?.totalAmount : null;
    const showInvoiceAction =
      onDownloadInvoice && resolvePaymentLogInvoiceTransactionId(item);
    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.background.primary,
            borderColor: colors.border.light,
          },
        ]}>
        <View style={styles.metaGrid}>
          <MetaRow
            label="Customer"
            value={displayValue(r?.name)}
            colors={colors}
          />
          <MetaRow
            label="Product"
            value={displayValue(r?.productName)}
            colors={colors}
          />
          <MetaRow
            label="Booking ID"
            value={displayValue(r?.bookingId)}
            colors={colors}
          />
          <MetaRow
            label="Amount"
            value={reportAmount(r?.amount, r?.currency)}
            colors={colors}
          />
          <MetaRow
            label="Total Paid"
            value={reportAmount(paid, r?.currency)}
            colors={colors}
          />
          <View style={styles.metaRow}>
            <Text variant="captionSmall" style={{color: colors.text.tertiary}}>
              Payment Status
            </Text>
            <Text
              variant="meta"
              weight="medium"
              style={{
                color,
                backgroundColor: color + '18',
                borderRadius: 6,
                paddingHorizontal: 6,
              }}>
              {value}
            </Text>
          </View>
          <MetaRow
            label="Generated At"
            value={formatPaymentDate(r?.generatedAt ?? '')}
            colors={colors}
          />
          <View style={styles.metaRow}>
            <Text variant="captionSmall" style={{color: colors.text.tertiary}}>
              Invoice
            </Text>
            {isDownloading ? (
              <ActivityIndicator size="small" color={colors.primary.main} />
            ) : showInvoiceAction ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Download payment invoice"
                disabled={downloadDisabled}
                hitSlop={10}
                onPress={() => onDownloadInvoice?.(item)}>
                <Icon
                  name="download"
                  library="Feather"
                  size={18}
                  color={
                    downloadDisabled
                      ? colors.text.tertiary
                      : colors.primary.main
                  }
                />
              </TouchableOpacity>
            ) : (
              <Text variant="meta" style={{color: colors.text.secondary}}>
                —
              </Text>
            )}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.background.primary,
          borderColor: colors.border.light,
        },
      ]}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View
            style={[
              styles.iconWrap,
              {backgroundColor: colors.primary.main + '18'},
            ]}>
            <Icon
              name={kindIcon(item.kind)}
              size={18}
              color={colors.primary.main}
            />
          </View>
          <View style={styles.headerText}>
            <Text
              variant="body"
              weight="semibold"
              style={{color: colors.text.primary}}>
              {isRecharge
                ? displayValue(item.rechargePackName)
                : displayValue(item.serviceName)}
            </Text>
            <Text
              variant="captionSmall"
              style={{color: colors.text.secondary, marginTop: 2}}>
              #{serialNumber} · {kindLabel(item.kind)}
            </Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <Text
            variant="body"
            weight="bold"
            style={{color: colors.text.primary}}>
            {formatAmount(item.amount)}
          </Text>
          {onDownloadInvoice ? (
            isDownloading ? (
              <ActivityIndicator
                size="small"
                color={colors.primary.main}
                style={styles.downloadAction}
              />
            ) : (
              <Icon
                name="download"
                size={18}
                color={
                  downloadDisabled
                    ? colors.text.tertiary
                    : colors.text.secondary
                }
                library="Feather"
                style={styles.downloadAction}
                onPress={() => {
                  if (!downloadDisabled) {
                    onDownloadInvoice(item);
                  }
                }}
              />
            )
          ) : null}
        </View>
      </View>

      <View style={styles.metaGrid}>
        <MetaRow
          label="Invoice"
          value={displayValue(item.invoiceNo)}
          colors={colors}
        />
        {isRecharge ? (
          <>
            <MetaRow
              label="Coins"
              value={displayValue(item.coins)}
              colors={colors}
            />
            <MetaRow
              label="Status"
              value={displayValue(item.status)}
              colors={colors}
            />
          </>
        ) : (
          <>
            <MetaRow
              label="Service type"
              value={displayValue(item.serviceType)}
              colors={colors}
            />
            <MetaRow
              label="Service Name"
              value={displayValue(item.serviceName)}
              colors={colors}
            />
            <MetaRow
              label="Taxable"
              value={formatAmount(item.taxableAmount)}
              colors={colors}
            />
            <MetaRow
              label="Total tax"
              value={formatAmount(item.totalTax)}
              colors={colors}
            />
          </>
        )}
        <MetaRow
          label="Payment date"
          value={formatPaymentDate(item.createdAt)}
          colors={colors}
        />
      </View>
    </View>
  );
};

const reportAmount = (
  amount: number | null | undefined,
  currency: string | null | undefined,
) => {
  if (amount == null || !Number.isFinite(Number(amount))) return '—';
  if (!currency) return String(amount);
  try {
    return formatCurrency(Number(amount), currency);
  } catch {
    return currency + ' ' + amount;
  }
};

const MetaRow = ({
  label,
  value,
  colors,
}: {
  label: string;
  value: string;
  colors: any;
}) => (
  <View style={styles.metaRow}>
    <Text variant="captionSmall" style={{color: colors.text.tertiary}}>
      {label}
    </Text>
    <Text
      variant="meta"
      weight="medium"
      style={{color: colors.text.primary, flex: 1, textAlign: 'right'}}
      numberOfLines={2}>
      {value}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    marginLeft: 10,
    flex: 1,
  },
  downloadAction: {
    marginTop: 8,
  },
  metaGrid: {
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
});

export default PaymentLogCard;
