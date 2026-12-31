import React, {useRef, useState} from 'react';
import {Keyboard, Pressable, StyleSheet, View} from 'react-native';
import {Icon} from '../../components/Icon';
import {Text} from '../../components/Text';
import {ASTRO_COLORS as c} from '../../theme/colors';
import {REPORT_CONFIG} from './astrologyReport.config';
import {PartnerBirthDetails} from './PartnerBirthDetails';
import {MatchMakingPreferences} from './MatchMakingPreferences';
import {matchStyles as s} from './matchMaking.styles';
import {
  emptyPartner,
  initialPreferences,
  prepareMatch,
  validatePartner,
  validatePreferences,
  PartnerBirthDetails as Partner,
} from './matchmaking';
import type {KundaliProduct} from './products';

const config = REPORT_CONFIG.MATCHMAKING;
function ReportPriceSummary({
  product,
  onReview,
}: {
  product: KundaliProduct;
  onReview: () => void;
}) {
  return (
    <View style={[s.card, styles.summary]}>
      <View style={styles.priceRow}>
        <View style={s.flex}>
          <Text allowFontScaling style={styles.label} weight="semibold">
            REPORT PRICE
          </Text>
          <Text allowFontScaling style={styles.price} weight="bold">
            ₹{Number(product.price).toLocaleString('en-IN')}
          </Text>
          <Text allowFontScaling color={c.heading} weight="medium">
            {product.name}
          </Text>
        </View>
        <View style={styles.emblem}>
          <Icon library="Ionicons" name="heart" size={30} color={c.accent} />
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onReview}
        style={({pressed}) => [styles.button, pressed && styles.pressed]}>
        <Text allowFontScaling weight="semibold" style={styles.buttonText}>
          {config.buttonText} →
        </Text>
      </Pressable>
    </View>
  );
}

interface Props {
  product: KundaliProduct;
  scrollToError: (y: number) => void;
}
export function MatchMakingForm({product, scrollToError}: Props) {
  const [partners, setPartners] = useState({
    male: {...emptyPartner},
    female: {...emptyPartner},
  });
  const [preferences, setPreferences] = useState(initialPreferences);
  const [draft, setDraft] =
    useState<ReturnType<typeof prepareMatch>['draft']>(null);
  const [attempted, setAttempted] = useState(false);
  const positions = useRef({male: 0, female: 0});
  const {male, female} = partners;
  function updatePartner(
    role: keyof typeof partners,
    change: Partial<Partner>,
  ) {
    setPartners(current => ({
      ...current,
      [role]: {...current[role], ...change},
    }));
    setDraft(null);
  }
  function reviewDetails() {
    Keyboard.dismiss();
    const result = prepareMatch(product.id, male, female, preferences);
    setAttempted(true);
    setDraft(result.draft);
    if (Object.keys(result.errors.male).length) {
      scrollToError(positions.current.male);
    } else if (Object.keys(result.errors.female).length) {
      scrollToError(positions.current.female);
    }
  }
  return (
    <>
      <View>
        <Text
          accessibilityRole="header"
          allowFontScaling
          style={s.heading}
          weight="semibold">
          {config.formHeading}
        </Text>
        <Text allowFontScaling style={s.subtitle}>
          {config.formDescription}
        </Text>
      </View>
      {(['male', 'female'] as const).map(role => (
        <PartnerBirthDetails
          key={role}
          role={role}
          value={partners[role]}
          errors={attempted ? validatePartner(partners[role]) : {}}
          onPosition={y => {
            positions.current[role] = y;
          }}
          onChange={change => updatePartner(role, change)}
        />
      ))}
      <MatchMakingPreferences
        value={preferences}
        errors={attempted ? validatePreferences(preferences) : {}}
        onChange={next => {
          setPreferences(next);
          setDraft(null);
        }}
      />
      <ReportPriceSummary product={product} onReview={reviewDetails} />
      {draft && (
        <Text
          allowFontScaling
          accessibilityLiveRegion="polite"
          color={c.primary}
          align="center">
          Match details are ready for review.
        </Text>
      )}
    </>
  );
}
const styles = StyleSheet.create({
  summary: {padding: 16, backgroundColor: c.cardBackground},
  priceRow: {flexDirection: 'row', alignItems: 'center', gap: 12},
  label: {
    fontSize: 11,
    lineHeight: 16,
    color: c.secondaryText,
    letterSpacing: 1,
  },
  price: {fontSize: 28, lineHeight: 36, color: c.accentText, fontWeight: '700'},
  emblem: {
    height: 58,
    width: 58,
    borderRadius: 29,
    backgroundColor: c.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    minHeight: 48,
    padding: 10,
    width: '100%',
    borderRadius: 12,
    backgroundColor: c.primary,
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    fontWeight: '600',
    color: c.white,
  },
  pressed: {opacity: 0.82},
});
