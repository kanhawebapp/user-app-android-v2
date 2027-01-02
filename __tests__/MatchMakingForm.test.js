import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Pressable, Text, TextInput} from 'react-native';
import {MatchMakingForm} from '../src/features/astro-insights/MatchMakingForm';
import {BirthSelectors} from '../src/features/astro-insights/BirthSelectors';
import {PlaceOfBirthInput} from '../src/components/Modal/ChatRequestModal/components/PlaceOfBirthInput';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({navigate: mockNavigate, isFocused: () => true}),
}));
jest.mock('../src/services/api/astrologyApi/astrology.api', () => ({
  resolveBirthPlace: jest.fn(async place =>
    place === 'Place 0'
      ? {lat: 11, lon: 12, timezone: -3.5}
      : {lat: 21, lon: 22, timezone: 5.75},
  ),
}));
import {graphqlRequest} from '../src/services/api/graphql.client';
jest.mock('../src/services/api/graphql.client', () => ({
  graphqlRequest: jest.fn(),
}));

jest.mock('../src/components/Text', () => ({
  Text: require('react-native').Text,
}));
jest.mock('../src/components/Icon', () => ({Icon: () => null}));
jest.mock(
  '../src/components/Modal/ChatRequestModal/components/PlaceOfBirthInput',
  () => ({PlaceOfBirthInput: () => null}),
);

test('validates both partners and books directly on Continue to Payment', async () => {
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
  const pay = () =>
    pressables('button')
      .find(node =>
        node
          .findAllByType(Text)
          .some(t => t.props.children === 'CONTINUE TO PAYMENT'),
      )
      .props.onPress();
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
  await act(async () => pay());
  expect(graphqlRequest).not.toHaveBeenCalled();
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
  tap(pressables('checkbox')[1]);
  graphqlRequest.mockResolvedValueOnce({
    createKundaliBooking: {
      id: 'match-id',
      productName: product.name,
      amount: 421,
      paymentStatus: 'PENDING',
    },
  });
  await act(async () => {
    await Promise.all([pay(), pay()]);
  });
  expect(mockNavigate).toHaveBeenCalledTimes(1);
  await act(async () => pay());
  expect(graphqlRequest).toHaveBeenCalledTimes(1);
  expect(graphqlRequest).toHaveBeenCalledWith(
    'CreateKundaliBooking',
    expect.any(String),
    {
      input: expect.objectContaining({
        kundaliProductId: product.id,
        name: 'Name 0 Name 1',
        gender: 'male',
        dob: '1992-01-01',
        tob: '00:00',
        pob: 'Place 0',
        latitude: 11,
        longitude: 12,
        timezone: '-03:30',
        language: 'hi',
      }),
    },
  );
  expect(mockNavigate).toHaveBeenCalledWith('PaymentScreenKundali', {
    booking: expect.objectContaining({
      id: 'match-id',
      productCode: 'MATCHMAKING',
      payload: expect.objectContaining({
        m_place: 'Place 0',
        m_latitude: 11,
        m_longitude: 12,
        m_timezone: -3.5,
        f_place: 'Place 1',
        f_latitude: 21,
        f_longitude: 22,
        f_timezone: 5.75,
        language: 'hi',
        chart_style: 'SOUTH_INDIAN',
        ashtakoot: false,
        dashakoot: false,
        papasamyam: true,
      }),
    }),
  });
  tree.unmount();
});
