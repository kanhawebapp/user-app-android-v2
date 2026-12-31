import React, {useState} from 'react';
import {Keyboard, Pressable, StyleSheet, View} from 'react-native';
import {Text} from '../../components/Text';
import {Icon} from '../../components/Icon';
import {ASTRO_COLORS as c} from '../../theme/colors';
import {matchStyles as s} from './matchMaking.styles';
import {
  chartOptions,
  languageOptions,
  MatchPreferences,
  CompatibilityOptions,
} from './matchmaking';

interface DropdownProps<T extends string> {
  label: string;
  options: Record<T, string>;
  value: T;
  error?: string;
  onSelect: (value: T) => void;
}
function Dropdown<T extends string>({
  label,
  options,
  value,
  error,
  onSelect,
}: DropdownProps<T>) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Text allowFontScaling style={s.label} weight="medium">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + ', ' + options[value]}
        accessibilityState={{expanded: open}}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(!open);
        }}
        style={[s.input, styles.row]}>
        <Text allowFontScaling style={styles.value}>
          {options[value]}
        </Text>
        <Icon
          library="Ionicons"
          name={open ? 'chevron-up' : 'chevron-down'}
          color={c.primary}
          size={17}
        />
      </Pressable>
      {open && (
        <View style={styles.menu}>
          {(Object.keys(options) as T[]).map(key => (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityState={{checked: value === key}}
              style={[styles.row, styles.item, value === key && styles.active]}
              onPress={() => {
                onSelect(key);
                setOpen(false);
              }}>
              <Text allowFontScaling style={styles.value}>
                {options[key]}
              </Text>
              {value === key && (
                <Icon
                  name="checkmark"
                  library="Ionicons"
                  size={18}
                  color={c.primary}
                />
              )}
            </Pressable>
          ))}
        </View>
      )}
      {!!error && (
        <Text allowFontScaling accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

const analysis = [
  ['ashtakoot', 'Ashtakoot Milan', '8-point Guna Milan analysis.'],
  ['dashakoot', 'Dashakoot Milan', '10-factor compatibility analysis.'],
  ['papasamyam', 'Papasamyam', 'Manglik and planetary compatibility.'],
] as const;
function CompatibilityAnalysis({
  value,
  onChange,
}: {
  value: CompatibilityOptions;
  onChange: (options: CompatibilityOptions) => void;
}) {
  return (
    <>
      <Text allowFontScaling weight="semibold" fontSize={16} color={c.heading}>
        Compatibility Analysis
      </Text>
      {analysis.map(([key, title, description]) => {
        const checked = value[key];
        return (
          <Pressable
            key={key}
            accessibilityRole="checkbox"
            accessibilityLabel={title + '. ' + description}
            accessibilityState={{checked}}
            onPress={() => onChange({...value, [key]: !checked})}
            style={[styles.row, styles.check, checked && styles.selected]}>
            <Icon
              library="Ionicons"
              name={checked ? 'checkbox' : 'square-outline'}
              color={checked ? c.primary : c.secondaryText}
              size={24}
            />
            <View style={s.flex}>
              <Text
                allowFontScaling
                weight="semibold"
                color={c.heading}
                fontSize={15}>
                {title}
              </Text>
              <Text allowFontScaling style={s.subtitle}>
                {description}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </>
  );
}
interface Props {
  value: MatchPreferences;
  errors: {language?: string; chartStyle?: string};
  onChange: (value: MatchPreferences) => void;
}
export function MatchMakingPreferences({value, errors, onChange}: Props) {
  return (
    <View style={s.card}>
      <View>
        <Text
          accessibilityRole="header"
          allowFontScaling
          style={s.heading}
          weight="semibold">
          Match Making Preferences
        </Text>
        <Text allowFontScaling style={s.subtitle}>
          Select the analysis options for your compatibility report.
        </Text>
      </View>
      <Dropdown
        label="Report Language"
        value={value.language}
        error={errors.language}
        options={languageOptions}
        onSelect={language => onChange({...value, language})}
      />
      <Dropdown
        label="Chart Style"
        value={value.chartStyle}
        error={errors.chartStyle}
        options={chartOptions}
        onSelect={chartStyle => onChange({...value, chartStyle})}
      />
      <CompatibilityAnalysis
        value={value.compatibility}
        onChange={compatibility => onChange({...value, compatibility})}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', gap: 10},
  value: {flex: 1, fontSize: 14, lineHeight: 20, color: c.heading},
  menu: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 10,
    overflow: 'hidden',
  },
  item: {minHeight: 46, paddingHorizontal: 12, paddingVertical: 8},
  active: {backgroundColor: c.cardBackground},
  check: {
    padding: 12,
    backgroundColor: c.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.border,
  },
  selected: {borderColor: c.primaryLight, backgroundColor: c.cardBackground},
});
