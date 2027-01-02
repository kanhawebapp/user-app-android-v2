import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  TextInput,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  ActivityIndicator,
  View,
} from 'react-native';
import {
  NavigationProp,
  RouteProp,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {RootStackParamList} from '../../components/AppContent/AppContent';
import {Text} from '../../components/Text';
import {NameInput} from '../../components/Modal/ChatRequestModal/components/NameInput';
import {PlaceOfBirthInput} from '../../components/Modal/ChatRequestModal/components/PlaceOfBirthInput';
import {Icon} from '../../components/Icon';
import {resolveBirthPlace} from '../../services/api/astrologyApi/astrology.api';
import type {BirthPlace} from '../../services/api/astrologyApi/astrology.types';
import {ASTRO_COLORS as c, colors} from '../../theme/colors';
import {ThemeContext, useTheme} from '../../theme/ThemeContext';
import {ProductInfoCard, ReportPrice} from './ProductInfoCard';
import {s} from './astrologyReport.styles';
import {resolveReportConfig} from './astrologyReport.config';
import {getReportById, KundaliProduct} from './products';
import {ChartTypeSelector, ReportLanguageSelector} from './ReportPreferences';
import {MatchMakingForm} from './MatchMakingForm';
import {
  bookingInput,
  createKundaliBooking,
  KundaliBooking,
} from './kundaliBooking';
import {BirthSelectors} from './BirthSelectors';
import {
  birthMoment,
  BirthInput,
  initialBirth,
  prepareReport,
} from './reportForm';

// Scope the shared intake inputs and their modals to the report palette.
function IntakeTheme({children}: React.PropsWithChildren) {
  const theme = useTheme();
  const value = useMemo(() => {
    return {
      ...theme,
      colors: {
        ...colors,
        primary: {...colors.primary, main: c.primary},
        background: {
          ...colors.background,
          primary: c.background,
          secondary: c.background,
        },
        border: {...colors.border, light: c.border},
        text: {
          ...colors.text,
          primary: c.heading,
          secondary: c.text,
          tertiary: c.secondaryText,
        },
        error: {...colors.error, main: c.accentText},
      },
    };
  }, [theme]);
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

function useBirthRecord() {
  const [form, setForm] = useState(initialBirth);
  const [retry, setRetry] = useState(0);
  const [resolved, setResolved] = useState<{
    key: string;
    location: BirthPlace | null;
  }>();
  const timestamp = birthMoment(form)?.getTime();
  const address = form.address.trim();
  const key = JSON.stringify([address, timestamp, retry]);
  const pending = !!address && resolved?.key !== key;
  const failed = !!address && !pending && !resolved?.location;
  useEffect(() => {
    if (!address) {
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      resolveBirthPlace(
        address,
        timestamp === undefined ? new Date() : new Date(timestamp),
      )
        .then(location => {
          if (active) {
            setResolved({key, location});
          }
        })
        .catch(() => {
          if (active) {
            setResolved({key, location: null});
          }
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, address, timestamp]);

  return {
    form,
    setForm,
    pending,
    failed,
    location: resolved?.key === key ? resolved.location : null,
    retryLookup: () => setRetry(n => n + 1),
  };
}

function BirthSection({
  record,
  update,
}: {
  record: ReturnType<typeof useBirthRecord>;
  update: (change: Partial<BirthInput>) => void;
}) {
  const {form, pending, failed, retryLookup} = record;
  return (
    <>
      <IntakeTheme>
        <View>
          <NameInput
            value={form.name}
            onChangeText={name => update({name})}
            inputStyle={s.input}
          />
          <BirthSelectors value={form} onChange={update} />
          <PlaceOfBirthInput
            value={form.address}
            onChangeText={(value: string) => update({address: value})}
            placeholder="Search birth place"
            inputStyle={s.input}
          />
        </View>
      </IntakeTheme>
      {pending && (
        <Text accessibilityLiveRegion="polite" style={s.copy}>
          Checking location and time zone…
        </Text>
      )}
      {failed && (
        <Pressable accessibilityRole="button" onPress={retryLookup}>
          <Text style={s.error}>
            Could not verify your birth place. Tap to retry or select another
            place.
          </Text>
        </Pressable>
      )}
    </>
  );
}

function BirthDetailsForm({product}: {product: KundaliProduct}) {
  const reportConfig = resolveReportConfig(product);
  const primary = useBirthRecord();
  const [year, setYear] = useState('');
  const [result, setResult] = useState<ReturnType<typeof prepareReport>>();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const bookings = useRef(new Map<string, KundaliBooking>());
  const submitting = useRef(false);
  const [loading, setLoading] = useState(false);
  const blocked = loading || primary.pending || primary.failed;
  function edit(record: typeof primary, change: Partial<BirthInput>) {
    record.setForm(old => ({...old, ...change}));
    setResult(undefined);
  }
  async function submit() {
    if (blocked || submitting.current) return;
    Keyboard.dismiss();
    const prepared = prepareReport(product, primary.form, primary.location, {
      reportYear: year,
    });
    setResult(prepared);
    if (!prepared.payload) return;
    const input = bookingInput(prepared.payload, primary.form.language);
    const key = JSON.stringify(input);
    submitting.current = true;
    setLoading(true);
    try {
      const booking =
        bookings.current.get(key) ?? (await createKundaliBooking(input));
      bookings.current.set(key, booking);
      if (navigation.isFocused()) {
        navigation.navigate('PaymentScreenKundali', {booking});
      }
    } catch {
      if (navigation.isFocused()) {
        Alert.alert(
          'Could not confirm booking',
          'Please check your connection and try again.',
        );
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }
  return (
    <View style={s.card} pointerEvents={loading ? 'none' : 'auto'}>
      <Text allowFontScaling style={s.title}>
        {reportConfig.formHeading}
      </Text>
      <Text allowFontScaling style={s.copy}>
        {reportConfig.formDescription}
      </Text>
      <BirthSection record={primary} update={change => edit(primary, change)} />
      {reportConfig.showVarshaphalYear && (
        <View>
          <Text color={c.heading} weight="medium">
            Report year (optional)
          </Text>
          <TextInput
            accessibilityLabel="Report year (optional)"
            value={year}
            keyboardType="number-pad"
            maxLength={4}
            placeholder="YYYY"
            placeholderTextColor={c.text}
            style={[s.input, s.yearInput]}
            onChangeText={value => {
              setYear(value);
              setResult(undefined);
            }}
          />
        </View>
      )}
      {reportConfig.showChartStyle && (
        <ChartTypeSelector
          value={primary.form}
          onChange={change => edit(primary, change)}
        />
      )}
      {reportConfig.showLanguage && (
        <ReportLanguageSelector
          value={primary.form}
          onChange={change => edit(primary, change)}
        />
      )}
      {result?.error && (
        <Text accessibilityRole="alert" style={s.error}>
          {result.error}
        </Text>
      )}
      <ReportPrice product={product} />
      <Pressable
        disabled={blocked}
        accessibilityRole="button"
        accessibilityState={{disabled: blocked, busy: loading}}
        onPress={submit}
        style={({pressed}) => [s.generate, (pressed || blocked) && s.dim]}>
        {loading ? (
          <ActivityIndicator color={c.white} />
        ) : (
          <Text
            allowFontScaling
            align="center"
            color={c.white}
            weight="semibold"
            fontSize={14}>
            CONTINUE TO PAYMENT
          </Text>
        )}
      </Pressable>
      <Text allowFontScaling color={c.accentText} align="center">
        ✦ Your personalized {product.name}
      </Text>
    </View>
  );
}

export default function AstrologyReportDetailsScreen() {
  const navigation = useNavigation();
  const scroll = useRef<ScrollView>(null);
  const {
    params: {productId},
  } = useRoute<RouteProp<RootStackParamList, 'AstrologyReportDetails'>>();
  const [product, setProduct] = useState<KundaliProduct>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setStatus('loading');
    setProduct(undefined);
    getReportById(productId)
      .then(item => {
        if (active) {
          setProduct(item);
          setStatus('ready');
        }
      })
      .catch(() => {
        if (active) {
          setStatus('error');
        }
      });
    return () => {
      active = false;
    };
  }, [productId, retry]);
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={[
        s.screen,
        {
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => navigation.goBack()}
          style={s.back}>
          <Icon
            name="arrow-back"
            library="Ionicons"
            color={c.heading}
            size={23}
          />
        </Pressable>
        <Text weight="semibold" style={[s.title, s.center]}>
          {product?.name ?? 'Report Details'}
        </Text>
      </View>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[s.body, {paddingBottom: insets.bottom + 28}]}>
        {status === 'loading' ? (
          <ActivityIndicator color={c.primary} />
        ) : status === 'error' ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setRetry(n => n + 1)}
            style={s.generate}>
            <Text align="center" color={c.white}>
              Could not load report. Retry
            </Text>
          </Pressable>
        ) : product && product.id === productId ? (
          <React.Fragment key={productId}>
            <ProductInfoCard product={product} />
            {product.code === 'MATCHMAKING' ? (
              <IntakeTheme>
                <MatchMakingForm
                  product={product}
                  scrollToError={y =>
                    scroll.current?.scrollTo({y, animated: true})
                  }
                />
              </IntakeTheme>
            ) : (
              <BirthDetailsForm product={product} />
            )}
          </React.Fragment>
        ) : (
          <Text style={s.error}>This report is unavailable.</Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
