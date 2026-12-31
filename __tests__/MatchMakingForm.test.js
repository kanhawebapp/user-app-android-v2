import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Pressable, Text, TextInput} from 'react-native';
import {MatchMakingForm} from '../src/features/astro-insights/MatchMakingForm';
import {BirthSelectors} from '../src/features/astro-insights/BirthSelectors';
import {PlaceOfBirthInput} from '../src/components/Modal/ChatRequestModal/components/PlaceOfBirthInput';

jest.mock('../src/components/Text', () => ({
  Text: require('react-native').Text,
}));
jest.mock('../src/components/Icon', () => ({Icon: () => null}));
jest.mock(
  '../src/components/Modal/ChatRequestModal/components/PlaceOfBirthInput',
  () => ({PlaceOfBirthInput: () => null}),
);

test('reviews independent partners, toggles preferences and invalidates a stale draft', () => {
  const scroll = jest.fn();
  const product = {
    id: 'test',
    price: 421,
    name: 'API Title',
    code: 'MATCHMAKING',
  };
  const tree = renderer.create(
    <MatchMakingForm product={product} scrollToError={scroll} />,
  );
  const find = type => tree.root.findAllByType(type);
  const pressables = role =>
    find(Pressable).filter(node => node.props.accessibilityRole === role);
  const lines = () =>
    find(Text).map(node =>
      React.Children.toArray(node.props.children).join(''),
    );
  const tap = node => act(() => node.props.onPress());
  const review = () =>
    tap(
      pressables('button').find(node =>
        node
          .findAllByType(Text)
          .some(t => String(t.props.children).includes('REVIEW MATCH DETAILS')),
      ),
    );
  const flags = () =>
    pressables('checkbox').map(node => node.props.accessibilityState.checked);
  expect(lines()).toEqual(
    expect.arrayContaining(['API Title', '₹421', 'English', 'North Indian']),
  );
  expect(flags()).toEqual([true, true, false]);
  tap(pressables('checkbox')[2]);
  expect(flags()).toEqual([true, true, true]);
  tap(pressables('checkbox')[0]);
  expect(flags()).toEqual([false, true, true]);
  for (const label of ['Report Language', 'Chart Style']) {
    tap(
      pressables('button').find(node =>
        node.props.accessibilityLabel?.startsWith(label),
      ),
    );
    tap(pressables('radio')[1]);
  }
  expect(lines()).toEqual(
    expect.arrayContaining(['हिन्दी (Hindi)', 'South Indian']),
  );
  review();
  expect(scroll).toHaveBeenCalled();
  expect(lines().filter(line => line === 'Enter first name.')).toHaveLength(2);
  act(() => find(TextInput)[0].props.onChangeText('Partner A'));
  expect(find(TextInput)[2].props.value).toBe('');
  expect(lines().filter(line => line === 'Enter first name.')).toHaveLength(1);
  act(() => {
    find(TextInput).forEach((node, i) => node.props.onChangeText('Name ' + i));
    find(BirthSelectors).forEach(node =>
      node.props.onChange({
        day: '01',
        month: '01',
        year: '1992',
        hour: '00',
        minute: '00',
      }),
    );
    find(PlaceOfBirthInput).forEach((node, i) => {
      expect(node.props.suggestionsOnly).toBe(true);
      node.props.onChangeText('Place ' + i);
    });
  });
  expect(find(PlaceOfBirthInput).map(node => node.props.value)).toEqual([
    'Place 0',
    'Place 1',
  ]);
  review();
  expect(lines()).toContain('Match details are ready for review.');
  tap(pressables('checkbox')[1]);
  expect(lines()).not.toContain('Match details are ready for review.');
  tree.unmount();
});
