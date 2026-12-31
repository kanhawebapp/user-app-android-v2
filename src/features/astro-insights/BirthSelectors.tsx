import React, {useState} from 'react';
import {
  Modal,
  Pressable,
  FlatList,
  View,
  StyleSheet,
  Keyboard,
} from 'react-native';
import {Text} from '../../components/Text';
import {Icon} from '../../components/Icon';
import {palette as c} from './AstrologyArt';
import type {BirthInput} from './miniHoroscope';

const range = (count: number, start = 0) =>
  Array.from({length: count}, (_, i) => String(start + i).padStart(2, '0'));
const labels = {
  gender: 'Gender',
  day: 'Day',
  month: 'Month',
  year: 'Year',
  hour: 'Hour',
  minute: 'Minute',
};
type Field = keyof typeof labels;
const options = {
  gender: ['male', 'female'],
  day: range(31, 1),
  month: range(12, 1),
  year: range(new Date().getFullYear() - 1899, 1900).reverse(),
  hour: range(24),
  minute: range(60),
};
const groups: {title: string; fields: Field[]}[] = [
  {title: 'Gender', fields: ['gender']},
  {title: 'Date of Birth', fields: ['day', 'month', 'year']},
  {title: 'Time of Birth (24-hour)', fields: ['hour', 'minute']},
];
export function BirthSelectors({
  value,
  onChange,
}: {
  value: BirthInput;
  onChange: (change: Partial<BirthInput>) => void;
}) {
  const [field, setField] = useState<Field | null>(null);
  const close = () => setField(null);
  return (
    <>
      {groups.map(({title, fields}) => (
        <View key={title} style={styles.group}>
          <Text color={c.heading} weight="medium">
            {title} *
          </Text>
          <View style={styles.row}>
            {fields.map(key => (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={labels[key] + ' ' + value[key]}
                style={styles.select}
                onPress={() => {
                  Keyboard.dismiss();
                  setField(key);
                }}>
                <Text
                  allowFontScaling
                  style={styles.option}
                  color={value[key] ? c.heading : c.description}>
                  {value[key] ||
                    (key === 'gender' ? 'Select gender' : labels[key])}
                </Text>
                <Icon
                  library="Ionicons"
                  name="chevron-down"
                  size={15}
                  color={c.gold}
                />
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      {field && (
        <Modal transparent animationType="fade" onRequestClose={close}>
          <View style={styles.overlay}>
            <Pressable
              accessibilityLabel="Close selector"
              style={StyleSheet.absoluteFill}
              onPress={close}
            />
            <View style={styles.sheet}>
              <View style={styles.heading}>
                <Text weight="semibold" color={c.heading}>
                  Select {labels[field]}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={close}
                  hitSlop={10}>
                  <Text color={c.button}>Cancel</Text>
                </Pressable>
              </View>
              <FlatList
                data={options[field]}
                keyExtractor={item => item}
                renderItem={({item}) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{selected: value[field] === item}}
                    style={styles.item}
                    onPress={() => {
                      onChange({[field]: item});
                      close();
                    }}>
                    <Text
                      allowFontScaling
                      style={styles.option}
                      color={c.heading}>
                      {item}
                    </Text>
                    {value[field] === item && (
                      <Icon
                        library="Ionicons"
                        name="checkmark"
                        size={20}
                        color={c.button}
                      />
                    )}
                  </Pressable>
                )}
              />
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}
const styles = StyleSheet.create({
  group: {gap: 8, marginBottom: 16},
  row: {flexDirection: 'row', gap: 6},
  select: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  option: {flexShrink: 1, textTransform: 'capitalize', fontSize: 14},
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(30,15,8,0.45)',
  },
  sheet: {
    width: '86%',
    maxWidth: 420,
    maxHeight: '68%',
    backgroundColor: c.white,
    borderRadius: 16,
    padding: 16,
  },
  heading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  item: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: c.border,
    justifyContent: 'space-between',
  },
});
