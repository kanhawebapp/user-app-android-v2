import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  Image,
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
import images from '../../../../assets/images';
import {useAuthStore} from '../../../../stores/auth.store';
import {useToast} from '../../../../context/ToastContext';
import {isValidPhoneNumber} from '../../../../utils/helpers';
import {useCreateHealingEnquiry} from '../../../../services/api/healingServices/healingEnquiry/useCreateHealingEnquiry';

const CONCERN_MAX_LENGTH = 1000;

const GENDER_OPTIONS = ['Male', 'Female', 'Others'] as const;
type EnquiryGender = (typeof GENDER_OPTIONS)[number];

const PROFILE_GENDER_MAP: Record<string, EnquiryGender> = {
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

interface HealingEnquiryModalProps {
  visible: boolean;
  onClose: () => void;
}

const EMPTY_FORM = {
  name: '',
  dob: '',
  phone: '',
  gender: null as EnquiryGender | null,
  concern: '',
};

type EnquiryStep = 'guidance' | 'form';

export const HealingEnquiryModal: React.FC<HealingEnquiryModalProps> = ({
  visible,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const user = useAuthStore(state => state.user);
  const {showSuccess, showError} = useToast();
  const {submitEnquiry, loading} = useCreateHealingEnquiry();

  const [step, setStep] = useState<EnquiryStep>('guidance');
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!visible) {
      return;
    }

    const mappedGender = user?.gender
      ? PROFILE_GENDER_MAP[user.gender.toLowerCase()] || null
      : null;

    setStep('guidance');
    setForm({
      name: user?.name?.trim() || '',
      dob: '',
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

  const handleContinueForGuidance = () => {
    // Guidance CTA only advances UI — no API call.
    setStep('form');
  };

  const handleSubmit = async () => {
    if (loading || !validate()) {
      return;
    }

    const dob = toApiDob(form.dob);
    if (!dob || !form.gender) {
      return;
    }

    try {
      const response = await submitEnquiry({
        name: form.name.trim(),
        phone: normalizeIndianMobile(form.phone),
        dob,
        gender: form.gender,
        concern: form.concern.trim(),
        tag: 'ENQUIRY',
      });

      if (!response?.id) {
        return;
      }

      showSuccess('Enquiry submitted successfully');
      setForm(EMPTY_FORM);
      setErrors({});
      setStep('guidance');
      onClose();
    } catch (err: any) {
      showError(
        err?.message || 'Unable to submit enquiry. Please try again.',
      );
    }
  };

  const renderGuidanceContent = () => (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.guidanceContent}>
      <Image
        source={images.FreeEnquiry}
        style={styles.guidanceImage}
        resizeMode="cover"
      />

      <Text style={styles.guidanceTitle} weight="semibold">
        ✨ FREE Enquiry
      </Text>

      <Text style={styles.guidanceHeadline} weight="semibold">
        Confused About Which Healing You Need?
      </Text>

      <Text style={styles.guidanceBody}>
        If you are unsure about which healing is right for you, or what can
        bring peace to your mind, don't worry.
      </Text>

      <Text style={styles.guidanceBody}>
        You can connect with our expert healer for a FREE enquiry and get
        personal guidance.
      </Text>

      <Text style={[styles.guidanceHeadline, styles.hindiHeadline]} weight="semibold">
        समझ नहीं आ रहा कि आपको कौन-सी हीलिंग चाहिए?
      </Text>

      <Text style={styles.guidanceBody}>
        अगर आप इस बात को लेकर उलझन में हैं कि आपके लिए कौन-सी हीलिंग सही रहेगी
        और आपके मन को शांति कैसे मिलेगी, तो चिंता न करें।
      </Text>

      <Text style={styles.guidanceBody}>
        आप हमारे अनुभवी हीलर से निःशुल्क पूछताछ कर सकते हैं और अपनी समस्या के
        अनुसार फ्री गाइडेंस ले सकते हैं।
      </Text>

      <TouchableOpacity
        style={styles.fullWidthButton}
        onPress={handleContinueForGuidance}
        activeOpacity={0.85}>
        <Text style={styles.submitText} weight="semibold">
          Continue for Free Guidance →
        </Text>
      </TouchableOpacity>

      <Text style={styles.footerText}>
        Free Initial Guidance • No Obligation
      </Text>
    </ScrollView>
  );

  const renderFormContent = () => (
    <>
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
            Mobile Number*
          </Text>
          <View
            style={[styles.phoneRow, errors.phone ? styles.inputError : null]}>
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
        onPress={handleSubmit}
        disabled={loading}
        activeOpacity={loading ? 1 : 0.85}>
        {loading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color="#fff" />
            <Text style={styles.submitText} weight="semibold">
              Submitting...
            </Text>
          </View>
        ) : (
          <Text style={styles.submitText} weight="semibold">
            Submit Enquiry →
          </Text>
        )}
      </TouchableOpacity>

      <Text style={styles.footerText}>
        Your details will be securely submitted for your consultation.
      </Text>
    </>
  );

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
                {step === 'form' ? 'Your Basic Details' : '✨ FREE Enquiry'}
              </Text>
              <TouchableOpacity
                onPress={handleClose}
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
                disabled={loading}>
                <Text style={styles.closeIcon}>✕</Text>
              </TouchableOpacity>
            </View>

            {step === 'guidance'
              ? renderGuidanceContent()
              : renderFormContent()}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

export default HealingEnquiryModal;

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
  guidanceContent: {
    paddingBottom: 12,
  },
  guidanceImage: {
    width: '100%',
    height: 180,
    borderRadius: 16,
    marginBottom: 14,
  },
  guidanceTitle: {
    fontSize: 18,
    color: '#1F1F2E',
    marginBottom: 8,
  },
  guidanceHeadline: {
    fontSize: 16,
    color: '#1F1F2E',
    marginBottom: 8,
  },
  hindiHeadline: {
    marginTop: 10,
  },
  guidanceBody: {
    fontSize: 13,
    color: '#6B6B80',
    lineHeight: 20,
    marginBottom: 8,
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
  fullWidthButton: {
    backgroundColor: colors.primary.main,
    borderRadius: 14,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitButton: {
    backgroundColor: colors.primary.main,
    borderRadius: 14,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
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
