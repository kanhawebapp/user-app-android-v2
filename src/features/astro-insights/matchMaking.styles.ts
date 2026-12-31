import {StyleSheet} from 'react-native';
import {ASTRO_COLORS as c} from '../../theme/colors';

export const matchStyles = StyleSheet.create({
  flex: {flex: 1, minWidth: 0},
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.white,
    padding: 14,
    gap: 12,
  },
  heading: {fontSize: 20, lineHeight: 27, fontWeight: '600', color: c.heading},
  subtitle: {fontSize: 13, lineHeight: 19, color: c.text, marginTop: 3},
  label: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    color: c.heading,
    marginBottom: 6,
  },
  input: {
    minHeight: 48,
    height: 'auto',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 10,
    borderColor: c.border,
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    backgroundColor: c.background,
    color: c.heading,
  },
  error: {fontSize: 13, lineHeight: 18, color: c.accentText, marginTop: 4},
});
