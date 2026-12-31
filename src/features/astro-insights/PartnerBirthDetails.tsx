import React from 'react';
import {StyleSheet, TextInput, View} from 'react-native';
import {PlaceOfBirthInput} from '../../components/Modal/ChatRequestModal/components/PlaceOfBirthInput';
import {Icon} from '../../components/Icon';
import {Text} from '../../components/Text';
import {ASTRO_COLORS as c} from '../../theme/colors';
import {BirthSelectors} from './BirthSelectors';
import type {
  PartnerBirthDetails as Partner,
  PartnerErrors,
} from './matchmaking';
import {matchStyles as s} from './matchMaking.styles';

interface Props {
  role: 'male' | 'female';
  value: Partner;
  errors: PartnerErrors;
  onChange: (change: Partial<Partner>) => void;
  onPosition: (y: number) => void;
}
export function PartnerBirthDetails({
  role,
  value,
  errors,
  onChange,
  onPosition,
}: Props) {
  const male = role === 'male';
  const title = male ? 'Male Details' : 'Female Details';
  return (
    <View
      onLayout={event => onPosition(event.nativeEvent.layout.y)}
      style={styles.card}>
      <View style={[styles.header, male ? styles.male : styles.female]}>
        <View style={[styles.avatar, male ? styles.purple : styles.orange]}>
          <Icon library="Ionicons" name={role} size={24} color={c.white} />
        </View>
        <View style={s.flex}>
          <Text
            allowFontScaling
            accessibilityRole="header"
            weight="semibold"
            style={[s.heading, male ? styles.groom : styles.bride]}>
            {title}
          </Text>
          <Text allowFontScaling style={s.subtitle}>
            {male
              ? "Enter the groom's birth information."
              : "Enter the bride's birth information."}
          </Text>
        </View>
      </View>
      <View style={styles.fields}>
        <View style={styles.names}>
          {(['firstName', 'lastName'] as const).map(key => {
            const first = key === 'firstName';
            const label = first ? 'First Name' : 'Last Name';
            return (
              <View key={key} style={s.flex}>
                <Text allowFontScaling style={s.label} weight="medium">
                  {label} *
                </Text>
                <TextInput
                  accessibilityLabel={title + ' ' + label}
                  style={s.input}
                  autoCapitalize="words"
                  autoCorrect={false}
                  placeholder={first ? 'First name' : 'Last name'}
                  placeholderTextColor={c.secondaryText}
                  value={value[key]}
                  onChangeText={text => onChange({[key]: text})}
                />
                {!!errors[key] && (
                  <Text
                    allowFontScaling
                    accessibilityRole="alert"
                    style={s.error}>
                    {errors[key]}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
        <BirthSelectors
          showGender={false}
          value={value}
          errors={errors}
          onChange={onChange}
        />
        <PlaceOfBirthInput
          suggestionsOnly
          value={value.birthPlace}
          onChangeText={(birthPlace: string) => onChange({birthPlace})}
          placeholder="Search birth place"
          inputStyle={s.input}
          error={errors.birthPlace}
        />
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    overflow: 'hidden',
    backgroundColor: c.white,
  },
  header: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14},
  avatar: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
  },
  male: {backgroundColor: c.cardBackground},
  female: {backgroundColor: c.accentLight},
  purple: {backgroundColor: c.primary},
  orange: {backgroundColor: c.accent},
  groom: {color: c.primary},
  bride: {color: c.accentText},
  fields: {padding: 14},
  names: {flexDirection: 'row', gap: 12, marginBottom: 12},
});
