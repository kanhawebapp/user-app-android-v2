import React, {useCallback, useMemo, useState} from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  type ImageSourcePropType,
  type ListRenderItemInfo,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useTheme} from '../../../../../theme';
import {Text} from '../../../../../components/Text';
import {Card} from '../../../../../components';
import images from '../../../../../assets/images';
import KundliPanel from '../../../../../features/free-services/components/KundliPanel';
import {
  getSuggestionSubmitLabel,
  SUGGESTION_FORM_DESCRIPTION,
  SUGGESTION_FORM_TITLE,
  type SuggestionCalculatorKind,
} from '../../../../../features/free-services/utils/suggestionCalculator';

type CalculatorCardBase = {
  title: string;
  subtitle: string;
  image: ImageSourcePropType;
};

type PanelCalculatorCard = CalculatorCardBase & {
  id: SuggestionCalculatorKind | 'nakshatra' | 'numerology';
};

/** Calculators with their own input screen, opened without KundliPanel. */
type RouteCalculatorCard = CalculatorCardBase & {
  id: 'kundlimilan';
  route: string;
};

type CalculatorCard = PanelCalculatorCard | RouteCalculatorCard;

const CARD_WIDTH = 220;
const CARD_MARGIN_RIGHT = 14;
const CARD_STRIDE = CARD_WIDTH + CARD_MARGIN_RIGHT;
const IMAGE_HEIGHT = 140;

/**
 * Local assets for Home list cards only.
 * Root cause of missing images: Card uses alignItems:'center', so Image with
 * width:'100%' collapses. Fixed widths + stretch wrapper keep them visible.
 */
const CALCULATORS: CalculatorCard[] = [
  {
    id: 'gem',
    title: 'Gemstones Calculator',
    subtitle: 'Life, Benefic & Lucky stones',
    image: images.Gem2,
  },
  {
    id: 'puja',
    title: 'Puja & Anusthan Calculator',
    subtitle: 'Recommended pujas for you',
    image: images.PujaNew,
  },
  {
    id: 'rudraksha',
    title: 'Rudraksha Calculator',
    subtitle: 'Find your recommended bead',
    image: images.RudraNew,
  },
  {
    id: 'lalkitab',
    title: 'Lal Kitab Calculator',
    subtitle: 'Predictions, debts, houses & planets',
    image: images.Laal,
  },
  {
    id: 'kp',
    title: 'KP Calculator',
    subtitle: 'Krishnamurti Paddhati planets & houses',
    image: images.Kp,
  },
  {
    id: 'kaalsarp',
    title: 'Kaal Sarp Calculator',
    subtitle: 'Check Kaal Sarp Dosha in your Kundli',
    image: images.Kaalsarp,
  },
  {
    id: 'pitradosha',
    title: 'Pitra Dosha Calculator',
    subtitle: 'Check Pitra Dosha in your Kundli',
    image: images.PitraDosha,
  },
  {
    id: 'sadhesati',
    title: 'Sadhe Sati Calculator',
    subtitle: 'Check your Shani Sade Sati status, phases & remedies',
    image: images.Sadesati,
  },
  {
    id: 'manglik',
    title: 'Manglik Calculator',
    subtitle: 'Indian Astrology / Manglik Dosha',
    image: images.Mangal,
  },
  {
    id: 'nakshatra',
    title: 'Nakshatra Calculator',
    subtitle: 'Previous day, today & next day predictions',
    image: images.Nakshatra,
  },
  {
    id: 'numerology',
    title: 'Numerology Calculator',
    subtitle: 'Your numbers, lucky colors & remedies',
    image: images.Numero,
  },
  {
    id: 'kundlimilan',
    title: 'Kundali Milan Calculator',
    subtitle: 'Ashtakoot Guna Milan & compatibility',
    image: images.KundliMatch,
    route: 'MatchMaking',
  },
];

const NAKSHATRA_SUBMIT_LABEL = 'GET NAKSHATRA REPORT';
const NUMEROLOGY_SUBMIT_LABEL = 'GET NUMEROLOGY REPORT';

/** Calculators that open their own screen instead of SuggestionCalculator. */
const DEDICATED_ROUTES: Partial<Record<PanelCalculatorCard['id'], string>> = {
  nakshatra: 'NakshatraPrediction',
  numerology: 'Numerology',
};

const getSubmitLabel = (id: PanelCalculatorCard['id']): string => {
  if (id === 'nakshatra') {
    return NAKSHATRA_SUBMIT_LABEL;
  }
  if (id === 'numerology') {
    return NUMEROLOGY_SUBMIT_LABEL;
  }
  return getSuggestionSubmitLabel(id);
};

export interface AstrologyCalculatorProps {
  style?: any;
}

type CalculatorItemProps = {
  item: CalculatorCard;
  titleColor: string;
  subtitleColor: string;
  imageBackground: string;
  onPress: (item: CalculatorCard) => void;
};

const CalculatorItem = React.memo(
  ({
    item,
    titleColor,
    subtitleColor,
    imageBackground,
    onPress,
  }: CalculatorItemProps) => {
    const handlePress = useCallback(() => {
      onPress(item);
    }, [item, onPress]);

    return (
      <Card style={styles.card}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handlePress}
          style={styles.touchable}>
          <View style={[styles.imageWrap, {backgroundColor: imageBackground}]}>
            <Image
              source={item.image}
              style={styles.image}
              resizeMode="cover"
            />
          </View>
          <View style={styles.content}>
            <Text
              variant="label"
              weight="semibold"
              numberOfLines={2}
              style={{color: titleColor}}>
              {item.title}
            </Text>
            <Text
              variant="caption"
              numberOfLines={2}
              style={[styles.subtitle, {color: subtitleColor}]}>
              {item.subtitle}
            </Text>
          </View>
        </TouchableOpacity>
      </Card>
    );
  },
);

const AstrologyCalculator: React.FC<AstrologyCalculatorProps> = ({style}) => {
  const theme = useTheme();
  const colors = theme.colors;
  const navigation = useNavigation<any>();
  const [selected, setSelected] = useState<PanelCalculatorCard | null>(null);

  const data = useMemo(() => CALCULATORS, []);

  const handleOpen = useCallback(
    (item: CalculatorCard) => {
      if ('route' in item) {
        navigation.navigate(item.route);
        return;
      }
      setSelected(item);
    },
    [navigation],
  );

  const handleClose = useCallback(() => {
    setSelected(null);
  }, []);

  const handleSuccess = useCallback(
    (result: any) => {
      const current = selected;
      if (!current) {
        return;
      }
      const kind = current.id;
      const title = current.title;
      setSelected(null);
      const dedicatedRoute = DEDICATED_ROUTES[kind];
      if (dedicatedRoute) {
        navigation.navigate(dedicatedRoute, {
          result,
          serviceTitle: title,
        });
        return;
      }
      navigation.navigate('SuggestionCalculator', {
        result,
        calculatorKind: kind,
        serviceTitle: title,
      });
    },
    [navigation, selected],
  );

  const keyExtractor = useCallback((item: CalculatorCard) => item.id, []);

  const getItemLayout = useCallback(
    (_: ArrayLike<CalculatorCard> | null | undefined, index: number) => ({
      length: CARD_STRIDE,
      offset: CARD_STRIDE * index,
      index,
    }),
    [],
  );

  const renderItem = useCallback(
    ({item}: ListRenderItemInfo<CalculatorCard>) => (
      <CalculatorItem
        item={item}
        titleColor={colors.text.primary}
        subtitleColor={colors.text.secondary}
        imageBackground={colors.background.secondary}
        onPress={handleOpen}
      />
    ),
    [
      colors.background.secondary,
      colors.text.primary,
      colors.text.secondary,
      handleOpen,
    ],
  );

  return (
    <View style={[styles.container, style]}>
      <Text
        variant="h6"
        weight="semibold"
        style={[styles.header, {color: colors.text.primary}]}>
        Astrology Calculators
      </Text>
      <FlatList
        horizontal
        data={data}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        initialNumToRender={5}
        windowSize={5}
        maxToRenderPerBatch={5}
        removeClippedSubviews={false}
      />

      {selected ? (
        <KundliPanel
          visible
          serviceTitle={selected.title}
          formTitle={SUGGESTION_FORM_TITLE}
          formDescription={SUGGESTION_FORM_DESCRIPTION}
          submitLabel={getSubmitLabel(selected.id)}
          showGender={false}
          onClose={handleClose}
          onSuccess={handleSuccess}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 8,
  },
  header: {
    marginBottom: 12,
  },
  scrollContent: {
    paddingRight: 4,
  },
  card: {
    width: CARD_WIDTH,
    marginRight: CARD_MARGIN_RIGHT,
    overflow: 'hidden',
    padding: 0,
    alignItems: 'stretch',
    justifyContent: 'flex-start',
  },
  touchable: {
    width: '100%',
  },
  imageWrap: {
    width: CARD_WIDTH,
    height: IMAGE_HEIGHT,
    overflow: 'hidden',
  },
  image: {
    width: CARD_WIDTH,
    height: IMAGE_HEIGHT,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    width: '100%',
  },
  subtitle: {
    marginTop: 4,
  },
});

export default AstrologyCalculator;
