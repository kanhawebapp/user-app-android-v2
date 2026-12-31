import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import type {RootStackParamList} from '../../components/AppContent/AppContent';
import {canOpenMini} from './miniHoroscope';
import {NavigationProp, useNavigation} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Icon} from '../../components/Icon';
import {Button} from '../../components/Button';
import {Text} from '../../components/Text';
import {SkeletonLoader} from '../../components/SkeletonLoader';
import {getActiveReports, reportImageUrl, ReportProduct} from './products';
import DestinyBanner from './DestinyBanner';
import AstrologyArt, {palette} from './AstrologyArt';

function ReportImage({image}: {image: ReportProduct['image']}) {
  const [failed, setFailed] = useState<string>();
  const uri = reportImageUrl(image);
  return (
    <View style={styles.icon}>
      {uri && failed !== uri ? (
        <Image
          key={uri}
          source={{uri}}
          style={styles.image}
          resizeMode="contain"
          onError={() => setFailed(uri)}
        />
      ) : (
        <AstrologyArt compact />
      )}
    </View>
  );
}

const skeletons = Array.from({length: 6}, () => null);
const gap = 12;
const padding = 16;

export default function AllAstrologyReportsScreen() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const {fontScale} = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const cardWidth = Math.max(0, (width - padding * 2 - gap) / 2);
  const scale = Math.max(1, fontScale);
  const lines = cardWidth / scale < 144 ? 3 : 2;
  const nameHeight = Math.ceil(lines * 21 * scale);
  const buttonHeight = Math.max(38, Math.ceil(20 * scale) + 12);
  const height = 120 + nameHeight + Math.ceil(30 * scale) + buttonHeight;
  const [products, setProducts] = useState<ReportProduct[]>([]);
  const [status, setStatus] = useState<
    'loading' | 'refreshing' | 'ready' | 'error'
  >('loading');
  const request = useRef(0);
  const load = useCallback(async (refresh = false) => {
    const current = ++request.current;
    setStatus(refresh ? 'refreshing' : 'loading');
    try {
      const rows = await getActiveReports();
      if (current !== request.current) {
        return;
      }
      setProducts(rows);
      setStatus('ready');
    } catch {
      if (current === request.current) {
        setStatus('error');
      }
    }
  }, []);
  useEffect(() => {
    load();
    return () => {
      request.current += 1;
    };
  }, [load]);

  return (
    <View
      style={[
        styles.screen,
        {
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}>
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.back}
          onPress={() => navigation.goBack()}>
          <Icon
            library="Ionicons"
            name="arrow-back"
            size={23}
            color={palette.heading}
          />
        </Pressable>
        <Text allowFontScaling weight="semibold" style={styles.title}>
          All Astrology Reports
        </Text>
      </View>
      <FlatList<ReportProduct | null>
        style={styles.list}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}
        contentContainerStyle={[
          styles.content,
          {paddingBottom: insets.bottom + 24},
        ]}
        numColumns={2}
        columnWrapperStyle={styles.row}
        refreshControl={
          <RefreshControl
            refreshing={status === 'refreshing'}
            onRefresh={() => load(true)}
            tintColor={palette.button}
            colors={[palette.button]}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <DestinyBanner />
            {status === 'error' && (
              <View style={styles.message}>
                <Text allowFontScaling style={styles.description}>
                  Unable to load astrology reports. Please try again.
                </Text>
                <Button
                  title="Retry"
                  style={styles.retry}
                  onPress={() => load(products.length > 0)}
                />
              </View>
            )}
            {status === 'ready' && !products.length && (
              <Text
                allowFontScaling
                style={[styles.description, styles.message]}>
                No astrology reports are available right now.
              </Text>
            )}
          </View>
        }
        data={!cardWidth ? [] : status === 'loading' ? skeletons : products}
        keyExtractor={(item, i) =>
          item ? String(item.id) : `placeholder-${i}`
        }
        renderItem={({item}) =>
          item ? (
            <View style={[styles.card, {width: cardWidth, height}]}>
              <ReportImage image={item.image} />
              <View style={[styles.nameBox, {height: nameHeight}]}>
                <Text
                  allowFontScaling
                  adjustsFontSizeToFit
                  numberOfLines={lines}
                  weight="semibold"
                  style={styles.name}>
                  {item.name}
                </Text>
              </View>
              <Text
                allowFontScaling
                adjustsFontSizeToFit
                numberOfLines={1}
                weight="bold"
                style={styles.price}>
                ₹{Number(item.price).toLocaleString('en-IN')}
              </Text>
              <Pressable
                disabled={!canOpenMini(item)}
                accessibilityRole="button"
                accessibilityLabel={`View Details for ${item.name}`}
                accessibilityState={{disabled: !canOpenMini(item)}}
                onPress={() => {
                  if (canOpenMini(item)) {
                    navigation.navigate('MiniHoroscope', {
                      productId: item.id,
                      product: item,
                    });
                  }
                }}
                style={[styles.button, {height: buttonHeight}]}>
                <Text
                  allowFontScaling
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  weight="medium"
                  style={styles.label}>
                  View Details
                </Text>
              </Pressable>
            </View>
          ) : (
            <SkeletonLoader
              width={cardWidth}
              height={height}
              borderRadius={16}
              backgroundColor={palette.card}
            />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: palette.white},
  bar: {minHeight: 54, paddingHorizontal: 48, justifyContent: 'center'},
  back: {
    position: 'absolute',
    left: 4,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 27,
    textAlign: 'center',
    color: palette.heading,
  },
  list: {width: '100%', maxWidth: 680, alignSelf: 'center'},
  content: {paddingHorizontal: padding},
  row: {gap, justifyContent: 'center', marginBottom: gap},
  header: {marginBottom: 16},
  description: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    color: palette.description,
  },
  message: {paddingTop: 32, gap: 16, alignItems: 'center'},
  retry: {backgroundColor: palette.button},
  card: {
    padding: 12,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 16,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  icon: {
    width: 64,
    height: 64,
    padding: 7,
    borderRadius: 32,
    backgroundColor: palette.icon,
    overflow: 'hidden',
  },
  image: {width: '100%', height: '100%'},
  nameBox: {justifyContent: 'center', width: '100%'},
  name: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
    textAlign: 'center',
    color: palette.heading,
  },
  price: {
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 30,
    textAlign: 'center',
    color: palette.heading,
  },
  button: {
    width: '100%',
    backgroundColor: palette.button,
    borderRadius: 8,
    justifyContent: 'center',
  },
  label: {
    fontWeight: '500',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: palette.white,
  },
});
