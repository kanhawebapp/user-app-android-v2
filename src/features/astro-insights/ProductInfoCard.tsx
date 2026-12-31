import React from 'react';
import {View} from 'react-native';
import {Text} from '../../components/Text';
import {ASTRO_COLORS as c} from '../../theme/colors';
import AstrologyArt from './AstrologyArt';
import {resolveReportConfig} from './astrologyReport.config';
import type {KundaliProduct} from './products';
import {s} from './astrologyReport.styles';

const features = [
  ['12', 'Houses'],
  ['Life', 'Analysis'],
  ['PDF', 'Detailed Report'],
] as const;

export function ReportPrice({product}: {product: KundaliProduct}) {
  return (
    <View style={s.price}>
      <Text allowFontScaling weight="semibold" color={c.accentText}>
        Report Price
      </Text>
      <Text allowFontScaling style={[s.highlight, s.amount]}>
        ₹{Number(product.price).toLocaleString('en-IN')}
      </Text>
    </View>
  );
}

export interface ProductInfoCardProps {
  product: KundaliProduct;
}
export function ProductInfoCard({product}: ProductInfoCardProps) {
  const reportConfig = resolveReportConfig(product);
  return (
    <View style={s.card}>
      <View style={s.art}>
        <AstrologyArt />
      </View>
      <View style={s.badge}>
        <Text allowFontScaling weight="semibold" style={s.badgeText}>
          {reportConfig.badge}
        </Text>
      </View>
      <Text allowFontScaling style={[s.title, s.center]}>
        {reportConfig.heading}
      </Text>
      {!!product.description?.trim() && (
        <Text allowFontScaling style={[s.copy, s.center]}>
          {product.description.trim()}
        </Text>
      )}
      <Text allowFontScaling style={[s.copy, s.center]}>
        Enter your birth details to generate your personalized astrological
        report.
      </Text>
      <View style={s.features}>
        {features.map(([value, label]) => (
          <View key={label} style={s.feature}>
            <Text allowFontScaling style={s.highlight}>
              {value}
            </Text>
            <Text
              allowFontScaling
              align="center"
              color={c.text}
              fontSize={12}
              lineHeight={17}>
              {label}
            </Text>
          </View>
        ))}
      </View>
      <ReportPrice product={product} />
    </View>
  );
}
