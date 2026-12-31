import React from 'react';
import {Image, StyleSheet} from 'react-native';
import Svg, {Circle, G, Path} from 'react-native-svg';
import {Text} from '../../components/Text';

import LinearGradient from 'react-native-linear-gradient';
import {ASTRO_COLORS as c} from '../../theme/colors';

const sparkle = 'M0 -6 Q1 -1 5 0 Q1 1 0 6 Q-1 1 -5 0 Q-1 -1 0 -6Z';

export default function DestinyBanner() {
  return (
    <LinearGradient
      colors={[c.primary, c.primaryLight]}
      start={{x: 0, y: 0}}
      end={{x: 1, y: 1}}
      style={styles.banner}>
      <Image
        accessible={false}
        source={require('../../assets/images/zodiac2.png')}
        resizeMode="contain"
        style={styles.wheel}
      />
      <Svg
        accessible={false}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox="0 0 340 130"
        preserveAspectRatio="none">
        <G fill={c.accent} opacity={0.9}>
          <Path d="M31 12 A12 12 0 1 0 42 30 A14 14 0 0 1 31 12Z" />
          <Path d={sparkle} transform="translate(53 20)" />
          <Path d={sparkle} transform="translate(21 99)" />
          <Path d={sparkle} transform="translate(298 112)" />
          <Path d={sparkle} transform="translate(316 23)" />
          <Path d={sparkle} transform="translate(170 15) scale(.75)" />
          <Path
            d="M124 15H160 M180 15H216"
            stroke={c.accentLight}
            strokeWidth=".6"
          />
          <Circle cx="15" cy="45" r="1.4" />
          <Circle cx="72" cy="13" r="1" />
          <Circle cx="45" cy="115" r="1.5" />
          <Circle cx="280" cy="16" r="1.5" />
          <Circle cx="324" cy="92" r="1.2" />
        </G>
        <G stroke={c.accentLight} strokeWidth=".7" opacity={0.35} fill="none">
          <Path d="M-6 64Q14 133 126 118 M-10 75Q27 137 138 125" />
          <Circle cx="358" cy="65" r="78" />
          <Circle cx="358" cy="65" r="82" strokeDasharray="1 4" />
        </G>
      </Svg>
      <Text
        allowFontScaling
        accessibilityRole="header"
        weight="bold"
        style={styles.heading}>
        Explore Your Destiny
      </Text>
      <Text allowFontScaling style={styles.subtitle}>
        Choose a personalized astrology report
      </Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: c.primary,
    borderRadius: 16,
    overflow: 'hidden',
    padding: 16,
    minHeight: 130,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  wheel: {
    width: 180,
    height: 180,
    left: '78%',
    top: -25,
    position: 'absolute',
    tintColor: c.accentLight,
    opacity: 0.25,
  },
  heading: {
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 34,
    color: c.white,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: c.white,
    textAlign: 'center',
  },
});
