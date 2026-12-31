import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {NavigationProp, useNavigation} from '@react-navigation/native';
import type {RootStackParamList} from '../../components/AppContent/AppContent';
import {Text} from '../../components/Text';
import AstrologyArt from './AstrologyArt';
import {ASTRO_COLORS as c} from '../../theme/colors';

export default function AstroInsightsCard() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => navigation.navigate('AllAstrologyReports')}
      style={({pressed}) => [styles.card, pressed && styles.pressed]}>
      <Text allowFontScaling weight="medium" style={styles.category}>
        PERSONALIZED ASTROLOGY
      </Text>
      <Text allowFontScaling weight="bold" style={styles.title}>
        Astro Insights
      </Text>
      <Text allowFontScaling style={styles.copy}>
        Discover your future with personalized Vedic astrology reports.
      </Text>
      <View style={styles.art}>
        <AstrologyArt />
      </View>
      <View style={styles.cta}>
        <Text allowFontScaling weight="semibold" style={styles.label}>
          Explore All Reports →
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginVertical: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.cardBackground,
    alignItems: 'center',
    gap: 6,
  },
  pressed: {opacity: 0.85},
  category: {
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 16,
    letterSpacing: 1.4,
    color: c.accentText,
    textAlign: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 35,
    color: c.heading,
    textAlign: 'center',
  },
  copy: {
    fontSize: 14,
    lineHeight: 21,
    color: c.text,
    textAlign: 'center',
    maxWidth: 310,
  },
  art: {aspectRatio: 16 / 9, width: '100%', maxWidth: 360, marginVertical: 6},
  cta: {
    width: '100%',
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: c.primary,
    justifyContent: 'center',
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
    color: c.white,
    textAlign: 'center',
  },
});
