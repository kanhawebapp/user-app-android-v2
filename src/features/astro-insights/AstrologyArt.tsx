import React from 'react';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Stop,
} from 'react-native-svg';

import {ASTRO_COLORS as c} from '../../theme/colors';

const rays = Array.from({length: 24}, (_, i) => i * 15);
const star = 'M0 -9 Q1 -1 7 0 Q1 1 0 9 Q-1 1 -7 0 Q-1 -1 0 -9Z';

export default function AstrologyArt({compact = false}: {compact?: boolean}) {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={compact ? '-66 -66 132 132' : '-160 -90 320 180'}
      accessible={false}>
      <Defs>
        <LinearGradient id="sun" x1="0%" y1="0%" x2="80%" y2="100%">
          <Stop offset="0" stopColor={c.accentLight} />
          <Stop offset="55%" stopColor={c.accent} />
          <Stop offset="1" stopColor={c.accentText} />
        </LinearGradient>
      </Defs>
      {!compact &&
        [-1, 1].map(side => (
          <G key={side} transform={`scale(${side} 1)`}>
            <Path
              d="M52 52 Q114 60 147 19 M55 43 Q116 49 155 -5 M61 -37 Q93 -59 143 -34"
              stroke={c.border}
              fill="none"
            />
            <Path d={star} transform="translate(106 -43)" fill={c.accent} />
            <Path
              d={star}
              transform="translate(140 32) scale(.65)"
              fill={c.accent}
            />
            <Circle cx="121" cy="24" r="3" fill={c.accent} />
            <Circle cx="90" cy="59" r="2" fill={c.accent} />
          </G>
        ))}
      {!compact && (
        <G stroke={c.primaryLight} fill="none">
          <Circle r="83" strokeDasharray="1 5" />
          <Circle r="77" />
          {rays.map(angle => (
            <G key={angle} transform={`rotate(${angle})`}>
              <Path
                d="M-8 -61 Q-8 -69 0 -76 Q8 -69 8 -61"
                fill={c.primarySoft}
              />
              <Circle cy="-68" r="1.5" fill={c.accent} />
            </G>
          ))}
        </G>
      )}
      <G
        stroke={compact ? c.accent : c.primary}
        fill="none"
        strokeWidth={compact ? 2 : 1}>
        <Circle r="62" fill={c.cardBackground} />
        <Circle r="58" />
        <Path d="M-41 -41H41V41H-41Z M-41 -41L41 41M41 -41L-41 41M0 -41L41 0L0 41L-41 0Z" />
        {rays
          .filter(a => a % 90 === 0)
          .map(angle => (
            <G key={angle} transform={`rotate(${angle})`}>
              <Path
                d={star}
                transform="translate(0 -49) scale(.55)"
                fill={c.accent}
              />
              <Circle cx="26" cy="-33" r="2" fill={c.accent} />
              <Circle cx="-26" cy="-33" r="2" fill={c.accent} />
            </G>
          ))}
        <Circle r="28" fill={c.accentLight} />
        {rays.map(angle => (
          <Path
            key={angle}
            transform={`rotate(${angle})`}
            d={angle % 30 ? 'M0 -16V-21' : 'M-2 -16L0 -26L2 -16Z'}
            fill={c.accent}
          />
        ))}
        <Circle r="14" fill="url(#sun)" />
        <Path
          d="M-9 -3Q-6 0 -3 -3 M3 -3Q6 0 9 -3 M-4 5Q0 8 4 5"
          stroke={c.heading}
          strokeLinecap="round"
        />
      </G>
    </Svg>
  );
}
