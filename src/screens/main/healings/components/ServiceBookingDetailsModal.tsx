import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import {Text} from '../../../../components/Text';
import {DatePickerInput} from '../../../../components/Modal/ChatRequestModal/components/DatePickerInput';
import {colors} from '../../../../theme';
import {useAuthStore} from '../../../../stores/auth.store';
import {useToast} from '../../../../context/ToastContext';
import {isValidPhoneNumber} from '../../../../utils/helpers';
import {useCreateServiceBooking} from '../../../../services/api/healingServices/serviceBooking/useServiceBooking';
import {CreateServiceBookingInput} from '../../../../services/api/healingServices/serviceBooking/serviceBooking.types';

const CONCERN_MAX_LENGTH = 1000;

const GENDER_OPTIONS = ['Male', 'Female', 'Others'] as const;
type BookingGender = (typeof GENDER_OPTIONS)[number];

const PROFILE_GENDER_MAP: Record<string, BookingGender> = {
  male: 'Male',
  female: 'Female',
  other: 'Others',
  others: 'Others',
};

const toApiDob = (value: string): string | null => {
  const parts = value.split('/');
  if (parts.length !== 3) {
    return null;
  }

  const [day, month, year] = parts;
  if (!day || !month || !year || year.length !== 4) {
    return null;
  }

  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
};

const normalizeIndianMobile = (value: string): string =>
  value.replace(/\D/g, '').slice(0, 10);

interface ServiceBookingDetailsModalProps {
  visible: boolean;
  serviceId: string;
  onClose: () => void;
  onBookingCreated: (bookingId: string) => void;
}

const EMPTY_FORM = {
  name: '',
  dob: '',
  pob: '',
  phone: '',
  gender: null as BookingGender | null,
  concern: '',
};

export const ServiceBookingDetailsModal: React.FC<
  ServiceBookingDetailsModalProps
> = ({visible, serviceId, onClose, onBookingCreated}) => {
  const insets = useSafeAreaInsets();
  const user = useAuthStore(state => state.user);
  const {showError} = useToast();
  const {submitBooking, loading} = useCreateServiceBooking();

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!visible) {
      return;
    }

    const mappedGender = user?.gender
      ? PROFILE_GENDER_MAP[user.gender.toLowerCase()] || null
      : null;

    setForm({
      name: user?.name?.trim() || '',
      dob: '',
      pob: '',
      phone: normalizeIndianMobile(user?.mobile || user?.phone || ''),
      gender: mappedGender,
      concern: '',
    });
    setErrors({});
  }, [visible, user]);

  const updateField = <K extends keyof typeof form>(
    key: K,
    value: (typeof form)[K],
  ) => {
    setForm(prev => ({...prev, [key]: value}));
    if (errors[key as string]) {
      setErrors(prev => {
        const next = {...prev};
        delete next[key as string];
        return next;
      });
    }
  };

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};

    if (!form.name.trim()) {
      nextErrors.name = 'Full name is required';
    }

    if (!form.dob.trim()) {
      nextErrors.dob = 'Date of birth is required';
    } else if (!toApiDob(form.dob)) {
      nextErrors.dob = 'Please select a valid date of birth';
    }

    if (!form.pob.trim()) {
      nextErrors.pob = 'Place of birth is required';
    }

    const phone = normalizeIndianMobile(form.phone);
    if (!phone) {
      nextErrors.phone = 'Mobile number is required';
    } else if (!isValidPhoneNumber(phone, '+91') || phone.length !== 10) {
      nextErrors.phone = 'Enter a valid 10-digit Indian mobile number';
    }

    if (!form.gender) {
      nextErrors.gender = 'Gender is required';
    }

    if (!form.concern.trim()) {
      nextErrors.concern = 'Please share your concern';
    } else if (form.concern.trim().length > CONCERN_MAX_LENGTH) {
      nextErrors.concern = `Concern must be under ${CONCERN_MAX_LENGTH} characters`;
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleClose = () => {
    if (loading) {
      return;
    }
    onClose();
  };

  const handleContinue = async () => {
    if (loading || !validate()) {
      return;
    }

    const dob = toApiDob(form.dob);
    if (!dob || !form.gender) {
      return;
    }

    if (!serviceId) {
      showError('Unable to continue. Please select a service again.');
      return;
    }

    if (!user?.id) {
      showError('Unable to continue. Please login again.');
      return;
    }

    const payload: CreateServiceBookingInput = {
      serviceId,
      userId: user.id,
      name: form.name.trim(),
      dob,
      pob: form.pob.trim(),
      phone: normalizeIndianMobile(form.phone),
      gender: form.gender,
      concern: form.concern.trim(),
    };

    try {
      const response = await submitBooking(payload);

      if (!response?.id) {
        if (response === null) {
          return;
        }
        showError('Booking was not created. Please try again.');
        return;
      }

      setForm(EMPTY_FORM);
      setErrors({});
      onClose();
      onBookingCreated(response.id);
    } catch (error: any) {
      showError(
        error?.message || 'Unable to create the booking. Please try again.',
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}>
          <View
            style={[
              styles.container,
              {paddingBottom: Math.max(insets.bottom, 16)},
            ]}>
            <View style={styles.header}>
              <Text style={styles.title} weight="semibold">
                Your Basic Details
              </Text>
              <TouchableOpacity
                onPress={handleClose}
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                disabled={loading}>
                <Text style={styles.closeIcon}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.scrollContent}>
              <View style={styles.inputContainer}>
                <Text style={styles.label} weight="medium">
                  Full Name*
                </Text>
                <TextInput
                  value={form.name}
                  onChangeText={text => updateField('name', text)}
                  style={[styles.input, errors.name ? styles.inputError : null]}
                  placeholder="Enter your full name"
                  placeholderTextColor="#A5A5B8"
                  autoCapitalize="words"
                />
                {errors.name ? (
                  <Text style={styles.errorText}>{errors.name}</Text>
                ) : null}
              </View>

              <DatePickerInput
                value={form.dob}
                onChangeText={text => updateField('dob', text)}
                error={errors.dob}
              />

              <View style={styles.inputContainer}>
                <Text style={styles.label} weight="medium">
                  Place of Birth*
                </Text>
                <TextInput
                  value={form.pob}
                  onChangeText={text => updateField('pob', text)}
                  style={[styles.input, errors.pob ? styles.inputError : null]}
                  placeholder="e.g. Delhi"
                  placeholderTextColor="#A5A5B8"
                  autoCapitalize="words"
                />
                {errors.pob ? (
                  <Text style={styles.errorText}>{errors.pob}</Text>
                ) : null}
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label} weight="medium">
                  Mobile Number*
                </Text>
                <View
                  style={[
                    styles.phoneRow,
                    errors.phone ? styles.inputError : null,
                  ]}>
                  <Text style={styles.countryCode} weight="medium">
                    +91
                  </Text>
                  <View style={styles.phoneDivider} />
                  <TextInput
                    value={form.phone}
                    onChangeText={text =>
                      updateField('phone', normalizeIndianMobile(text))
                    }
                    style={styles.phoneInput}
                    placeholder="Enter mobile number"
                    placeholderTextColor="#A5A5B8"
                    keyboardType="phone-pad"
                    maxLength={10}
                  />
                </View>
                {errors.phone ? (
                  <Text style={styles.errorText}>{errors.phone}</Text>
                ) : null}
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label} weight="medium">
                  Gender*
                </Text>
                <View style={styles.genderRow}>
                  {GENDER_OPTIONS.map(option => {
                    const selected = form.gender === option;
                    return (
                      <TouchableOpacity
                        key={option}
                        style={[
                          styles.genderChip,
                          selected ? styles.genderChipSelected : null,
                        ]}
                        onPress={() => updateField('gender', option)}
                        activeOpacity={0.7}>
                        <Text
                          style={
                            selected
                              ? styles.genderChipTextSelected
                              : styles.genderChipText
                          }
                          weight={selected ? 'semibold' : 'regular'}>
                          {option}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {errors.gender ? (
                  <Text style={styles.errorText}>{errors.gender}</Text>
                ) : null}
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label} weight="medium">
                  Your Concern*
                </Text>
                <TextInput
                  value={form.concern}
                  onChangeText={text =>
                    updateField('concern', text.slice(0, CONCERN_MAX_LENGTH))
                  }
                  style={[
                    styles.input,
                    styles.concernInput,
                    errors.concern ? styles.inputError : null,
                  ]}
                  placeholder="Share what guidance you need"
                  placeholderTextColor="#A5A5B8"
                  multiline
                  textAlignVertical="top"
                  maxLength={CONCERN_MAX_LENGTH}
                />
                <Text style={styles.charCounter}>
                  {form.concern.length}/{CONCERN_MAX_LENGTH}
                </Text>
                {errors.concern ? (
                  <Text style={styles.errorText}>{errors.concern}</Text>
                ) : null}
              </View>
            </ScrollView>

            <TouchableOpacity
              style={[styles.submitButton, loading ? styles.submitDisabled : null]}
              onPress={handleContinue}
              disabled={loading}
              activeOpacity={loading ? 1 : 0.85}>
              {loading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color="#fff" />
                  <Text style={styles.submitText} weight="semibold">
                    Creating Booking...
                  </Text>
                </View>
              ) : (
                <Text style={styles.submitText} weight="semibold">
                  Continue to Select Astrologer →
                </Text>
              )}
            </TouchableOpacity>

            <Text style={styles.footerText}>
              Your details will be securely submitted for your consultation.
            </Text>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

export default ServiceBookingDetailsModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  keyboardView: {
    maxHeight: '92%',
  },
  container: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 16,
    maxHeight: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 20,
    color: '#1F1F2E',
    flex: 1,
    marginRight: 12,
  },
  closeIcon: {
    fontSize: 20,
    color: '#6B6B80',
    paddingHorizontal: 4,
  },
  scrollContent: {
    paddingBottom: 12,
  },
  inputContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    color: '#1F1F2E',
    marginBottom: 8,
  },
  input: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E6EF',
    backgroundColor: '#F7F8FC',
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#1F1F2E',
  },
  inputError: {
    borderColor: colors.error.main,
  },
  phoneRow: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E6EF',
    backgroundColor: '#F7F8FC',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  countryCode: {
    fontSize: 15,
    color: '#1F1F2E',
  },
  phoneDivider: {
    width: 1,
    height: 22,
    backgroundColor: '#D7D7E2',
    marginHorizontal: 10,
  },
  phoneInput: {
    flex: 1,
    fontSize: 15,
    color: '#1F1F2E',
    paddingVertical: 0,
  },
  concernInput: {
    height: 120,
    paddingTop: 14,
    paddingBottom: 14,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 10,
  },
  genderChip: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E6E6EF',
    backgroundColor: '#F7F8FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderChipSelected: {
    backgroundColor: colors.primary.main,
    borderColor: colors.primary.main,
  },
  genderChipText: {
    fontSize: 14,
    color: '#1F1F2E',
  },
  genderChipTextSelected: {
    fontSize: 14,
    color: '#fff',
  },
  charCounter: {
    marginTop: 6,
    fontSize: 12,
    color: '#8A8A9A',
    textAlign: 'right',
  },
  errorText: {
    marginTop: 6,
    fontSize: 12,
    color: colors.error.main,
  },
  submitButton: {
    backgroundColor: colors.primary.main,
    borderRadius: 14,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    paddingHorizontal: 12,
  },
  submitDisabled: {
    opacity: 0.7,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  submitText: {
    color: '#fff',
    fontSize: 15,
    textAlign: 'center',
  },
  footerText: {
    marginTop: 10,
    marginBottom: 4,
    fontSize: 12,
    color: '#8A8A9A',
    textAlign: 'center',
    lineHeight: 16,
  },
});
