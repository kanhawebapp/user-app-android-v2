import React, {useState} from 'react';
import {RouteProp, useNavigation, useRoute} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import RazorpayCheckout from 'react-native-razorpay';
import {create} from 'zustand';
import type {RootStackParamList} from '../../components/AppContent/AppContent';
import PaymentScreen from '../../screens/main/wallet/PaymentScreen';
import {useToast} from '../../context/ToastContext';
import {useAuthStore} from '../../stores/auth.store';
import {
  createDownloadReportOrder,
  downloadKundaliReport,
  downloadMatchmakingReport,
} from './kundaliBooking';
import {ExpiredReportLink, saveReport} from './kundaliPdf';

type Step =
  | {stage: 'generate'; bookingId: string}
  | {stage: 'download'; bookingId: string; url: string; name: string}
  | {stage: 'done'};

// Preserve progress when the details screen reopens the same booking.
const useReports = create<Record<string, Step | undefined>>(() => ({}));
const useActivity = create<Record<string, string>>(() => ({}));

export default function PaymentScreenKundali() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    params: {booking},
  } = useRoute<RouteProp<RootStackParamList, 'PaymentScreenKundali'>>();
  const isMatchmaking = booking.productCode === 'MATCHMAKING';
  const user = useAuthStore(state => state.user);
  const {showError, showSuccess} = useToast();
  const key = JSON.stringify([user?.id, booking.id]);
  const step = useReports(state => state[key]);
  const loading = useActivity(state => state[key] || '');
  const setLoading = (status: string) => useActivity.setState({[key]: status});
  const [notice, setNotice] = useState('');

  async function proceed(couponCode: string) {
    if (useActivity.getState()[key]) return;
    if (useReports.getState()[key]?.stage === 'done') return;
    setLoading('Please wait…');
    setNotice('');
    let current: Step | undefined = useReports.getState()[key];
    const advance = (next: Step) => {
      useReports.setState({[key]: next});
      return next;
    };
    try {
      if (!current) {
        setLoading('Creating payment order…');
        const order = await createDownloadReportOrder(booking.id, couponCode);
        if (!navigation.isFocused()) return;
        setLoading('Waiting for Razorpay…');
        try {
          await RazorpayCheckout.open({
            key: order.razorpayKeyId,
            order_id: order.orderId,
            amount: order.amount,
            currency: order.currency,
            name: 'Dhwani Astro LLP',
            description: order.productName,
            notes: {bookingId: order.bookingId, serviceType: 'KUNDALI'},
            prefill: {
              name: user?.name || '',
              contact: user?.mobile || '',
              email: user?.email || '',
            },
          });

          current = advance({stage: 'generate', bookingId: booking.id});
        } catch (error: any) {
          showError(
            error?.code === 'Payment Cancelled' || Number(error?.code) === 0
              ? 'Payment cancelled.'
              : 'Payment failed. If debited, check payment history before trying again.',
          );
          return;
        }
      }
      if (current.stage === 'generate') {
        setLoading('Preparing report…');
        const report = isMatchmaking
          ? await downloadMatchmakingReport(current.bookingId, booking.payload)
          : await downloadKundaliReport(current.bookingId);

        current = advance({
          stage: 'download',
          bookingId: current.bookingId,
          url: report.url,
          name: report.name?.trim() || booking.productName,
        });
      }
      if (current.stage === 'download') {
        setLoading('Downloading PDF…');
        await saveReport(
          current.bookingId,
          current.name,
          current.url,
          percent => setLoading(`Downloading PDF ${percent}%`),
        );
        advance({stage: 'done'});
        showSuccess('Report downloaded successfully.');
        if (navigation.isFocused()) {
          // Return to AllAstrologyReports without leaving checkout or details in history.
          navigation.pop(2);
        }
      }
    } catch (error) {
      if (current?.stage === 'download' && error instanceof ExpiredReportLink) {
        advance({stage: 'generate', bookingId: current.bookingId});
        setNotice(
          'Download link expired. Retry the report to get a fresh link.',
        );
        return;
      }
      const message =
        current?.stage === 'download'
          ? 'Payment confirmed. Check your connection and available storage, then retry the download.'
          : error instanceof Error
          ? error.message
          : 'Request failed. Please try again.';
      setNotice(message);
      showError(message);
    } finally {
      setLoading('');
    }
  }

  const labels = {
    generate: 'Retry report',
    download: 'Retry download',
    done: 'Done',
  };
  return (
    <PaymentScreen
      paymentType="kundali"
      kundaliBooking={booking}
      reportAction={{
        proceed,
        loading,
        notice,
        label: step && labels[step.stage],
      }}
      onBack={() => navigation.goBack()}
    />
  );
}
