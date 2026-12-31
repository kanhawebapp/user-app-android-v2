import React from 'react';
import renderer from 'react-test-renderer';
import {Text} from 'react-native';
import {ProductInfoCard} from '../src/features/astro-insights/ProductInfoCard';
import {REPORT_CONFIG} from '../src/features/astro-insights/astrologyReport.config';

jest.mock('../src/components/Text', () => ({
  Text: require('react-native').Text,
}));
jest.mock('../src/features/astro-insights/AstrologyArt', () => () => null);

test.each(Object.entries(REPORT_CONFIG))(
  'renders %s with its own badge and shared features',
  (code, config) => {
    const product = {
      name: 'Sample Report',
      code,
      description: 'Description from catalog',
      price: 471,
    };
    const card = renderer.create(<ProductInfoCard product={product} />);
    const lines = card.root
      .findAllByType(Text)
      .map(node => React.Children.toArray(node.props.children).join(''));
    expect(lines).toEqual([
      config.badge,
      config.heading ?? 'Personalized Sample Report',
      product.description,
      expect.stringContaining('Enter your birth details'),
      '12',
      'Houses',
      'Life',
      'Analysis',
      'PDF',
      'Detailed Report',
      'Report Price',
      '₹471',
    ]);
    card.unmount();
  },
);
