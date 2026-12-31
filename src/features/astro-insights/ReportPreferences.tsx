import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import Svg, {Path, Rect} from 'react-native-svg';
import {Text} from '../../components/Text';
import {Icon} from '../../components/Icon';
import {ASTRO_COLORS as c} from '../../theme/colors';
import type {BirthInput, ChartStyle, ReportLanguage} from './reportForm';

const charts: {value: ChartStyle; label: string; path: string}[] = [
  {
    value: 'north_indian',
    label: 'North Indian',
    path: 'M2 2L74 74 M74 2L2 74 M38 2L74 38L38 74L2 38Z',
  },
  {
    value: 'south_indian',
    label: 'South Indian',
    path: 'M20 2V74 M56 2V74 M2 20H74 M2 56H74 M38 2V20 M38 56V74 M2 38H20 M56 38H74',
  },
  {
    value: 'east_indian',
    label: 'East Indian',
    path: 'M26 2V74 M50 2V74 M2 26H74 M2 50H74 M2 2L26 26 M74 2L50 26 M2 74L26 50 M74 74L50 50',
  },
];
const languages: {value: ReportLanguage; label: string}[] = [
  {value: 'en', label: 'English'},
  {value: 'hi', label: 'हिन्दी (Hindi)'},
];

function Choice({
  label,
  checked,
  onPress,
  path,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
  path?: string;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{checked}}
      onPress={onPress}
      style={[
        styles.choice,
        !path && styles.language,
        checked && styles.selected,
      ]}>
      {path && (
        <View style={styles.diagram}>
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 76 76"
            accessible={false}>
            <Rect
              x="2"
              y="2"
              width="72"
              height="72"
              stroke={c.primary}
              strokeWidth={2}
              fill={c.cardBackground}
            />
            <Path d={path} stroke={c.accent} strokeWidth={1.6} fill="none" />
          </Svg>
        </View>
      )}
      <Text allowFontScaling weight="medium" style={styles.label}>
        {label}
      </Text>
      <View style={path ? styles.indicator : undefined}>
        <Icon
          library="Ionicons"
          name={checked ? 'checkmark-circle' : 'ellipse-outline'}
          size={19}
          color={checked ? c.accent : c.primaryLight}
        />
      </View>
    </Pressable>
  );
}

type Preferences = Pick<BirthInput, 'chartStyle' | 'language'>;
interface PreferenceProps {
  value: Preferences;
  onChange: (change: Partial<Preferences>) => void;
}
export function ChartTypeSelector({value, onChange}: PreferenceProps) {
  return (
    <>
      <Text allowFontScaling weight="semibold" color={c.heading}>
        Select Chart Type
      </Text>
      <View
        style={styles.row}
        accessibilityRole="radiogroup"
        accessibilityLabel="Select Chart Type">
        {charts.map(chart => (
          <Choice
            key={chart.value}
            label={chart.label}
            path={chart.path}
            checked={value.chartStyle === chart.value}
            onPress={() => onChange({chartStyle: chart.value})}
          />
        ))}
      </View>
    </>
  );
}
export function ReportLanguageSelector({value, onChange}: PreferenceProps) {
  return (
    <>
      <Text allowFontScaling weight="semibold" color={c.heading}>
        Report Language
      </Text>
      <View
        style={styles.row}
        accessibilityRole="radiogroup"
        accessibilityLabel="Report Language">
        {languages.map(language => (
          <Choice
            key={language.value}
            label={language.label}
            checked={value.language === language.value}
            onPress={() => onChange({language: language.value})}
          />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: 6},
  choice: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingHorizontal: 5,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 10,
    borderColor: c.border,
    backgroundColor: c.white,
    gap: 6,
  },
  selected: {
    borderWidth: 2,
    borderColor: c.accent,
    backgroundColor: c.accentLight,
    paddingHorizontal: 4,
    paddingVertical: 9,
  },
  diagram: {width: '100%', maxWidth: 74, aspectRatio: 1},
  label: {
    fontSize: 13,
    lineHeight: 19,
    color: c.heading,
    textAlign: 'center',
    flexShrink: 1,
  },
  indicator: {marginTop: 'auto'},
  language: {flexDirection: 'row', minHeight: 48, justifyContent: 'center'},
});
