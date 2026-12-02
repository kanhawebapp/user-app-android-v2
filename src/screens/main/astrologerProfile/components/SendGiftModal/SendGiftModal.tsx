import React, { useCallback, useMemo } from 'react';
import { View, ScrollView, TouchableOpacity } from 'react-native';
import { ModalHeader } from './components/ModalHeader';
import { WalletBalanceCard } from './components/WalletBalanceCard';
import { GiftGrid } from './components/GiftGrid';
import { RechargeSection } from './components/RechargeSection';
import { GiftHistoryList } from './components/GiftHistoryList';
import { styles } from './SendGiftModal.styles';
import { Gift } from '../../../../../services/api/gift/gift.types';
import { Button, Icon, Modal, Text, useTheme } from '../../../../../components';
import { useWallet } from '../../../../../services/api/wallet/wallet.hooks';
import { useRechargePacks } from '../../../../../services/api/recharge/recharge.hooks';
import { RechargePack } from '../../../../../services/api/recharge/recharge.types';
import { useGiftHistory } from '../../../../../services/api/giftHistory/useGiftHistory';
import { useProfile } from '../../../../../services/api/profile/profile.hooks';
import { useRechargeOrder } from '../../../../../services/api/recharge/recharge.order.hooks';
import { openRazorpayCheckout } from '../../../../../services/api/recharge/razorpay.service';
import AnalyticsService from '../../../../../services/analytics/AnalyticsService';
import { AnalyticsEvents } from '../../../../../services/analytics/analytics.events';

interface SendGiftModalProps {
  visible: boolean;
  onClose: () => void;
  gifts: Gift[];
  astrologerName?: string;
  astrologerProfilePic?: string;
  onSendGift?: (gift: Gift, message: string) => void;
  loading?: boolean;
}

export const SendGiftModal: React.FC<SendGiftModalProps> = ({
  visible,
  onClose,
  gifts,
  astrologerName,
  astrologerProfilePic,
  onSendGift,
  loading = false,
}) => {
  const theme = useTheme();
  const colors = theme.colors;

  // Wallet
  const { wallet, loading: walletBalanceLoading } = useWallet();
  const balanceCoins = wallet?.balanceCoins ?? 0;
  const [activeTab, setActiveTab] = React.useState<'gift' | 'history'>('gift');
  // Recharge packs
  const { data: rechargePacks, loading: rechargePackLoading } = useRechargePacks();
  const [selectedPack, setSelectedPack] = React.useState<RechargePack | null>(null);

  // Gift history
  const {
    data: giftHistory,
    loading: getGiftHistoryLoading,
  } = useGiftHistory();

  // Local state for gift selection
  const [selectedGift, setSelectedGift] = React.useState<Gift | null>(null);
  const [message, setMessage] = React.useState('');

  // Profile for payment
  const { profile } = useProfile();
  const { createOrder, loading: orderLoading } = useRechargeOrder();

  // Handle send gift
  const handleSendGift = useCallback(() => {
    if (selectedGift) {
      onSendGift?.(selectedGift, message);
      setSelectedGift(null);
      setMessage('');
    }
  }, [selectedGift, message, onSendGift]);

  // Handle pack selection
  const handlePackSelect = useCallback((pack: RechargePack) => {
    setSelectedPack(pack);
  }, []);

  // Handle gift selection
  const handleGiftSelect = useCallback((gift: Gift) => {
    setSelectedGift(gift);
  }, []);

  // Handle proceed to pay
  const handleProceedToPay = useCallback(async () => {
    if (!selectedPack) {
      return;
    }

    try {
      const order = await createOrder(selectedPack.id);
      await openRazorpayCheckout({
        order,
        user: profile,
        selectedPack,
      });
      AnalyticsService.logEvent(AnalyticsEvents.GIFT_RECHARGE_SUCCESS, {
        pack_id: selectedPack.id,
        amount: Number(selectedPack.price) || 0,
      });
      AnalyticsService.logPurchase(Number(selectedPack.price) || 0, {
        payment_type: 'gift_recharge',
        pack_id: selectedPack.id,
      });
    } catch (error: any) {
      console.log('PAYMENT FAILED', error);
      const cancelled =
        error?.code === 'Payment Cancelled' ||
        /cancel/i.test(String(error?.description || error?.message || ''));
      if (cancelled) {
        AnalyticsService.logPaymentCancelled('other');
      } else {
        AnalyticsService.logEvent(AnalyticsEvents.GIFT_RECHARGE_FAILED, {
          pack_id: selectedPack.id,
          reason: error?.message || 'payment_failed',
        });
      }
    }
  }, [selectedPack, createOrder, profile]);

  // Close handler - reset selections
  const handleClose = useCallback(() => {
    setSelectedGift(null);
    setMessage('');
    setSelectedPack(null);
    onClose();
  }, [onClose]);

  const sendGiftDisabled = !selectedGift || loading;
  const payDisabled = !selectedPack || rechargePackLoading || orderLoading;


  const modalContentStyle = useMemo(
    () => ({
      marginHorizontal: 8,
      maxHeight: '99%',
      borderRadius: 2,
      overflow: 'hidden',
    }),
    [],
  );
  return (
    // <Modal
    //   visible={visible}
    //   onClose={handleClose}
    //   animationType="slide"
    //   dismissOnBackdropPress
    //   contentStyle={modalContentStyle}>
    <Modal
      visible={visible}
      onClose={handleClose}
      animationType="fade"
      dismissOnBackdropPress
      contentStyle={{
        // margin: 0,
        justifyContent: 'flex-end',
        backgroundColor: 'white',
      }}>
      <View
        style={[
          styles.modalSheet,
          {
            backgroundColor: colors.background.primary,
          },
        ]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Header */}
          {/* <ModalHeader title="Send Gift" onClose={handleClose} colors={colors} /> */}
          <View style={styles.header}>

            <View style={styles.dragHandle} />

            <View style={styles.headerRow}>

              <Text
                variant="h6"
                weight="semibold">
                Send Gift
              </Text>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleClose}
                style={[
                  styles.closeButton,
                  {
                    backgroundColor: colors.background.secondary
                  }
                ]}>

                <Icon
                  name="close"
                  library="MaterialIcons"
                  size={20}
                  color={colors.text.primary}
                />

              </TouchableOpacity>

            </View>

          </View>

          {/* {astrologerName && (
          <AstrologerCard
            name={astrologerName}
            profilePic={astrologerProfilePic}
          />
        )} */}

          <WalletBalanceCard
            balance={balanceCoins}
            loading={walletBalanceLoading}
            astrologerName={astrologerName}
            astrologerProfilePic={astrologerProfilePic}
          />

          <View
            style={{
              flexDirection: 'row',
              marginHorizontal: 16,
              marginBottom: 12,
              backgroundColor: colors.background.secondary,
              borderRadius: 12,
              padding: 4,
            }}>
            {/* <Button
              title="Send Gift"
              variant={activeTab === 'gift' ? 'primary' : 'ghost'}
              size="small"
              style={{ flex: 1 }}
              onPress={() => setActiveTab('gift')}
            />

            <Button
              title="History"
              variant={activeTab === 'history' ? 'primary' : 'ghost'}
              size="small"
              style={{ flex: 1 }}
              onPress={() => setActiveTab('history')}
            /> */}

            <TouchableOpacity
              onPress={() => setActiveTab('gift')}
              style={[
                styles.tab,
                activeTab === 'gift' ? {
                  backgroundColor: colors.primary.main
                } : {
                  backgroundColor: colors.background.secondary
                }
              ]}>

              <Text
                weight="medium"
                color={
                  activeTab === 'gift'
                    ? colors.primary.contrastText
                    : colors.text.secondary
                }>
                Send Gift
              </Text>

            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setActiveTab('history')}
              style={[
                styles.tab,
                activeTab === 'history' ? {
                  backgroundColor: colors.primary.main
                } : {
                  backgroundColor: colors.background.secondary
                }
              ]}>

              <Text
                weight="medium"
                color={
                  activeTab === 'history'
                    ? colors.primary.contrastText
                    : colors.text.secondary
                }>
                History
              </Text>

            </TouchableOpacity>
          </View>

          {/* Gift Selection Section */}
          {activeTab === 'gift' ? (
            <>
              {/* Gift Selection Section */}
              <View style={styles.section}>
                <Text
                  variant="bodySmall"
                  weight="medium"
                  color={colors.text.secondary}
                  style={styles.sectionTitle}>
                  Choose a gift
                </Text>

                <GiftGrid
                  gifts={gifts}
                  selectedGift={selectedGift}
                  onGiftSelect={handleGiftSelect}
                />
              </View>

                <RechargeSection
                  packs={rechargePacks || []}
                  selectedPack={selectedPack}
                  onSelectPack={handlePackSelect}
                  loading={rechargePackLoading}
                />
            </>
          ) : (
            <View
              style={{
                paddingHorizontal: 16,
                paddingBottom: 20,
              }}>
              <Text
                variant="bodySmall"
                weight="medium"
                color={colors.text.secondary}
                style={styles.sectionTitle}>
                Gift History
              </Text>

              <GiftHistoryList
                history={giftHistory}
                loading={getGiftHistoryLoading}
              />
            </View>
          )}



        </ScrollView>
      </View>

      {/* Button Container - Fixed at bottom */}
      <View style={styles.buttonContainer}>
        <Button
          title="Recharge Wallet"
          variant="outline"
          size="large"
          onPress={handleProceedToPay}
          loading={orderLoading || rechargePackLoading}
          disabled={payDisabled}
          style={styles.button}
          leftIcon={
            <Icon
              name="account-balance-wallet"
              size={20}
              color={colors.primary.main}
              library="MaterialIcons"
            />
          }
        />
        <Button
          title="Send Gift"
          variant="primary"
          size="large"
          onPress={handleSendGift}
          loading={loading}
          disabled={sendGiftDisabled}
          style={styles.button}
          leftIcon={
            <Icon
              name="send"
              size={20}
              color={colors.primary.contrastText}
              library="MaterialIcons"
            />
          }
        />
      </View>

    </Modal>
  );
};

export default SendGiftModal;

