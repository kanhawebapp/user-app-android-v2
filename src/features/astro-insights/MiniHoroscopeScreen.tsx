import React, {useEffect, useState} from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {RouteProp, useNavigation, useRoute} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {RootStackParamList} from '../../components/AppContent/AppContent';
import {Text} from '../../components/Text';
import {NameInput} from '../../components/Modal/ChatRequestModal/components/NameInput';
import {PlaceOfBirthInput} from '../../components/Modal/ChatRequestModal/components/PlaceOfBirthInput';
import {Icon} from '../../components/Icon';
import {resolveBirthPlace} from '../../services/api/astrologyApi/astrology.api';
import type {BirthPlace} from '../../services/api/astrologyApi/astrology.types';
import AstrologyArt, {palette as c} from './AstrologyArt';
import {ReportPreferences} from './ReportPreferences';
import {BirthSelectors} from './BirthSelectors';
import {
  birthMoment,
  BirthInput,
  canOpenMini,
  initialBirth,
  prepareMini,
} from './miniHoroscope';
import {reportImageUrl, ReportProduct} from './products';

const features = [
  ['12', 'Houses'],
  ['Life', 'Analysis'],
  ['PDF', 'Detailed Report'],
];

function ReportPrice({product}: {product: ReportProduct}) {
  return (
    <View style={s.price}>
      <Text allowFontScaling weight="semibold" color={c.heading}>
        Report Price
      </Text>
      <Text allowFontScaling style={s.highlight}>
        ₹{Number(product.price).toLocaleString('en-IN')}
      </Text>
    </View>
  );
}

function ProductInfo({product}: {product: ReportProduct}) {
  const uri = reportImageUrl(product.image);
  const [failed, setFailed] = useState(false);
  return (
    <View style={[s.card, s.info]}>
      <View style={s.art}>
        {uri && !failed ? (
          <Image
            source={{uri}}
            onError={() => setFailed(true)}
            resizeMode="contain"
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <AstrologyArt />
        )}
      </View>
      <Text
        allowFontScaling
        align="center"
        color={c.gold}
        weight="semibold"
        fontSize={13}>
        Quick &amp; Personalized Astrology Insights
      </Text>
      <Text allowFontScaling style={[s.title, s.center]}>
        Personalized {product.name.trim()} Report
      </Text>
      <Text allowFontScaling style={[s.copy, s.center]}>
        {product.description?.trim() ||
          'A concise reading of your birth chart and the twelve astrological houses.'}
      </Text>
      <Text allowFontScaling style={[s.copy, s.center]}>
        Enter your birth details to generate your personalized astrological
        report.
      </Text>
      <View style={s.features}>
        {features.map(([value, label]) => (
          <View key={label} style={s.feature}>
            <Text allowFontScaling style={s.highlight}>
              {value}
            </Text>
            <Text
              allowFontScaling
              align="center"
              color={c.description}
              fontSize={12}
              lineHeight={17}>
              {label}
            </Text>
          </View>
        ))}
      </View>
      <ReportPrice product={product} />
    </View>
  );
}

function BirthForm({product}: {product: ReportProduct}) {
  const [form, setForm] = useState(initialBirth);
  const [result, setResult] = useState<ReturnType<typeof prepareMini>>();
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

  function update(change: Partial<BirthInput>) {
    setForm(old => ({...old, ...change}));
    setResult(undefined);
  }
  function submit() {
    Keyboard.dismiss();
    setResult(
      prepareMini(
        product,
        form,
        resolved?.key === key ? resolved.location : null,
      ),
    );
  }
  return (
    <View style={s.card}>
      <Text allowFontScaling style={s.title}>
        Enter Your Birth Details
      </Text>
      <Text allowFontScaling style={s.copy}>
        Provide your birth details to receive a concise horoscope report with
        essential astrological insights and an overview of your birth chart.
      </Text>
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
      {pending && (
        <Text accessibilityLiveRegion="polite" style={s.copy}>
          Checking location and time zone…
        </Text>
      )}
      {failed && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setRetry(n => n + 1)}>
          <Text style={s.error}>
            Could not verify your birth place. Tap to retry or select another
            place.
          </Text>
        </Pressable>
      )}
      <ReportPreferences value={form} onChange={update} />
      {result?.error && (
        <Text accessibilityRole="alert" style={s.error}>
          {result.error}
        </Text>
      )}
      <ReportPrice product={product} />
      <Pressable
        disabled={pending || failed}
        accessibilityRole="button"
        accessibilityState={{disabled: pending || failed}}
        onPress={submit}
        style={({pressed}) => [
          s.generate,
          (pressed || pending || failed) && s.dim,
        ]}>
        <Text
          allowFontScaling
          align="center"
          color={c.white}
          weight="semibold"
          fontSize={14}>
          GENERATE MINI HOROSCOPE
        </Text>
      </Pressable>
      <Text allowFontScaling color={c.gold} align="center">
        ✦ Your personalized Mini Horoscope
      </Text>
      {result?.payload && (
        <Text accessibilityLiveRegion="polite" style={[s.copy, s.center]}>
          Your birth details are ready. No report has been generated.
        </Text>
      )}
    </View>
  );
}

export default function MiniHoroscopeScreen() {
  const navigation = useNavigation();
  const {
    params: {productId, product},
  } = useRoute<RouteProp<RootStackParamList, 'MiniHoroscope'>>();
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
          {product.name}
        </Text>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[s.body, {paddingBottom: insets.bottom + 28}]}>
        {productId === product.id && canOpenMini(product) ? (
          <>
            <ProductInfo product={product} />
            <BirthForm product={product} />
          </>
        ) : (
          <Text style={s.error}>This report is unavailable.</Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: {flex: 1, backgroundColor: c.white},
  bar: {minHeight: 54, paddingHorizontal: 48, justifyContent: 'center'},
  back: {
    position: 'absolute',
    left: 4,
    height: 44,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: 16,
    gap: 16,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    borderColor: c.border,
    padding: 16,
    gap: 12,
  },
  info: {backgroundColor: '#FFF3DD'},
  art: {
    height: 124,
    aspectRatio: 16 / 9,
    maxWidth: '100%',
    alignSelf: 'center',
  },
  center: {textAlign: 'center'},
  title: {fontSize: 20, lineHeight: 27, fontWeight: '700', color: c.heading},
  copy: {fontSize: 14, lineHeight: 21, color: c.description},
  features: {flexDirection: 'row', gap: 6},
  feature: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: c.icon,
    paddingVertical: 10,
    paddingHorizontal: 3,
    borderRadius: 12,
  },
  highlight: {
    fontSize: 21,
    lineHeight: 28,
    fontWeight: '700',
    color: c.heading,
  },
  price: {
    borderTopWidth: 1,
    borderColor: c.border,
    paddingTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  input: {
    height: 'auto',
    minHeight: 48,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.white,
    color: c.heading,
  },
  generate: {
    minHeight: 48,
    padding: 10,
    borderRadius: 10,
    backgroundColor: c.button,
    justifyContent: 'center',
  },
  dim: {opacity: 0.6},
  error: {color: '#9D3020', fontSize: 14, lineHeight: 21},
});
