import React, {useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import {Card} from '../../../components/Card';
import {Icon} from '../../../components/Icon';
import {Text} from '../../../components/Text';
import {useTheme} from '../../../theme';
import type {
  BasicGemSuggestionResponse,
  GemSuggestionItem,
  PujaSuggestionItem,
  PujaSuggestionResponse,
  RudrakshaSuggestionResponse,
} from '../../../services/api/astrologyApi/astrology.types';
import {useSuggestionCalculator} from '../hooks/useSuggestionCalculator';
import {
  getSuggestionCalculatorTitle,
  hasRudrakshaSuggestion,
  mapGemSuggestionCards,
  mapPujaSuggestionItems,
  type SuggestionCalculatorKind,
} from '../utils/suggestionCalculator';
import ListStateView from './ListStateView';

export interface SuggestionCalculatorViewProps {
  result: any;
  calculatorKind: SuggestionCalculatorKind;
  serviceTitle?: string;
  onBack: () => void;
}

const ASTROLOGY_ASSET_BASE = 'https://astrologyapi.com';

const resolveApiImageUri = (imgUrl?: string | null): string | null => {
  if (!imgUrl || typeof imgUrl !== 'string' || !imgUrl.trim()) {
    return null;
  }
  if (imgUrl.startsWith('http://') || imgUrl.startsWith('https://')) {
    return imgUrl;
  }
  return `${ASTROLOGY_ASSET_BASE}${imgUrl.startsWith('/') ? '' : '/'}${imgUrl}`;
};

const formatApiValue = (value: unknown): string | null => {
  if (value == null) {
    return null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length ? trimmed : null;
  }
  if (typeof value === 'boolean' || typeof value === 'number') {
    return String(value);
  }
  return String(value);
};

const FieldRow = React.memo(
  ({
    label,
    value,
    labelColor,
    valueColor,
  }: {
    label: string;
    value: unknown;
    labelColor: string;
    valueColor: string;
  }) => {
    const display = formatApiValue(value);
    if (display == null) {
      return null;
    }
    return (
      <View style={styles.fieldRow}>
        <Text
          variant="caption"
          style={[styles.fieldLabel, {color: labelColor}]}>
          {label}
        </Text>
        <Text variant="bodySmall" weight="medium" style={{color: valueColor}}>
          {display}
        </Text>
      </View>
    );
  },
);

const SectionBadge = React.memo(
  ({
    label,
    color,
    background,
  }: {
    label: string;
    color: string;
    background: string;
  }) => (
    <View style={[styles.badge, {backgroundColor: background}]}>
      <Text variant="caption" weight="bold" style={{color}}>
        {label}
      </Text>
    </View>
  ),
);

const GemSectionCard = React.memo(
  ({
    sectionKey,
    item,
    primaryColor,
    badgeBackground,
    textPrimary,
    textSecondary,
  }: {
    sectionKey: string;
    item: GemSuggestionItem;
    primaryColor: string;
    badgeBackground: string;
    textPrimary: string;
    textSecondary: string;
  }) => (
    <Card style={styles.resultCard}>
      <View style={styles.resultContent}>
        <SectionBadge
          label={sectionKey}
          color={primaryColor}
          background={badgeBackground}
        />
        <FieldRow
          label="Gem Name"
          value={item.name}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Gem Key"
          value={item.gem_key}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Semi Gem"
          value={item.semi_gem}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Finger"
          value={item.wear_finger}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Weight"
          value={item.weight_caret}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Metal"
          value={item.wear_metal}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Day"
          value={item.wear_day}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Deity"
          value={item.gem_deity}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
      </View>
    </Card>
  ),
);

const PujaSuggestionCard = React.memo(
  ({
    item,
    primaryColor,
    badgeBackground,
    textPrimary,
    textSecondary,
  }: {
    item: PujaSuggestionItem;
    primaryColor: string;
    badgeBackground: string;
    textPrimary: string;
    textSecondary: string;
  }) => (
    <Card style={styles.resultCard}>
      <View style={styles.resultContent}>
        <View style={styles.rowBetween}>
          {item.priority != null ? (
            <SectionBadge
              label={`Priority ${item.priority}`}
              color={primaryColor}
              background={badgeBackground}
            />
          ) : (
            <View />
          )}
          {item.status != null ? (
            <Text
              variant="caption"
              weight="semibold"
              style={{color: primaryColor}}>
              {formatApiValue(item.status)}
            </Text>
          ) : null}
        </View>
        {item.title ? (
          <Text
            variant="body"
            weight="bold"
            style={[styles.pujaTitle, {color: textPrimary}]}>
            {item.title}
          </Text>
        ) : null}
        <FieldRow
          label="Puja ID"
          value={item.puja_id}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="One Line"
          value={item.one_line}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Summary"
          value={item.summary}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
      </View>
    </Card>
  ),
);

const SuggestionCalculatorView: React.FC<SuggestionCalculatorViewProps> = ({
  result,
  calculatorKind,
  serviceTitle,
  onBack,
}) => {
  const theme = useTheme();
  const colors = theme.colors;
  const title = serviceTitle || getSuggestionCalculatorTitle(calculatorKind);
  const badgeBackground = `${colors.primary.main}14`;

  const {data, loading, error, missingDetails, reload} =
    useSuggestionCalculator(calculatorKind, result);

  const [rudrakshaImageFailed, setRudrakshaImageFailed] = useState(false);

  const gemCards = useMemo(
    () =>
      calculatorKind === 'gem'
        ? mapGemSuggestionCards(data as BasicGemSuggestionResponse | null)
        : [],
    [calculatorKind, data],
  );

  const pujaItems = useMemo(
    () =>
      calculatorKind === 'puja'
        ? mapPujaSuggestionItems(data as PujaSuggestionResponse | null)
        : [],
    [calculatorKind, data],
  );

  const pujaSummary =
    calculatorKind === 'puja'
      ? (data as PujaSuggestionResponse | null)?.summary
      : null;

  const rudraksha =
    calculatorKind === 'rudraksha'
      ? (data as RudrakshaSuggestionResponse | null)
      : null;

  const rudrakshaImageUri = useMemo(
    () => resolveApiImageUri(rudraksha?.img_url),
    [rudraksha?.img_url],
  );

  const renderBody = () => {
    if (missingDetails) {
      return (
        <ListStateView
          empty
          emptyText="Birth details are required. Please complete the calculator form."
        />
      );
    }

    if (loading) {
      return (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primary.main} />
          <Text
            variant="caption"
            style={[styles.loadingText, {color: colors.text.secondary}]}>
            Loading suggestions...
          </Text>
        </View>
      );
    }

    if (error) {
      return (
        <ListStateView
          error={error}
          errorText="Failed to load suggestions."
          onRetry={reload}
        />
      );
    }

    if (calculatorKind === 'gem') {
      if (!gemCards.length) {
        return (
          <ListStateView empty emptyText="No gemstone suggestions available." />
        );
      }
      return (
        <View style={styles.list}>
          <Text
            variant="h6"
            weight="semibold"
            style={[styles.sectionTitle, {color: colors.text.primary}]}>
            Gemstone Suggestions
          </Text>
          {gemCards.map(card => (
            <GemSectionCard
              key={card.key}
              sectionKey={String(card.key)}
              item={card.item}
              primaryColor={colors.primary.main}
              badgeBackground={badgeBackground}
              textPrimary={colors.text.primary}
              textSecondary={colors.text.secondary}
            />
          ))}
        </View>
      );
    }

    if (calculatorKind === 'puja') {
      if (!pujaItems.length) {
        return (
          <ListStateView empty emptyText="No puja suggestions available." />
        );
      }

      return (
        <View style={styles.list}>
          <Text
            variant="h6"
            weight="semibold"
            style={[styles.sectionTitle, {color: colors.text.primary}]}>
            Puja Suggestions
          </Text>
          {pujaSummary ? (
            <Card style={styles.summaryCard}>
              <View style={styles.resultContent}>
                <Text
                  variant="caption"
                  weight="semibold"
                  style={{color: colors.primary.main, marginBottom: 6}}>
                  Summary
                </Text>
                <Text variant="bodySmall" style={{color: colors.text.primary}}>
                  {pujaSummary}
                </Text>
              </View>
            </Card>
          ) : null}
          {pujaItems.map((item, index) => (
            <PujaSuggestionCard
              key={item.puja_id || `suggestion-${index}`}
              item={item}
              primaryColor={colors.primary.main}
              badgeBackground={badgeBackground}
              textPrimary={colors.text.primary}
              textSecondary={colors.text.secondary}
            />
          ))}
        </View>
      );
    }

    if (!hasRudrakshaSuggestion(rudraksha)) {
      return (
        <ListStateView empty emptyText="No rudraksha suggestions available." />
      );
    }

    return (
      <View style={styles.list}>
        <Text
          variant="h6"
          weight="semibold"
          style={[styles.sectionTitle, {color: colors.text.primary}]}>
          Rudraksha Suggestion
        </Text>
        <Card style={styles.resultCard}>
          {rudrakshaImageUri && !rudrakshaImageFailed ? (
            <Image
              source={{uri: rudrakshaImageUri}}
              style={styles.resultImage}
              resizeMode="cover"
              onError={() => setRudrakshaImageFailed(true)}
            />
          ) : null}
          <View style={styles.resultContent}>
            <FieldRow
              label="Rudraksha Name"
              value={rudraksha?.name}
              labelColor={colors.text.secondary}
              valueColor={colors.text.primary}
            />
            <FieldRow
              label="Rudraksha Key"
              value={rudraksha?.rudraksha_key}
              labelColor={colors.text.secondary}
              valueColor={colors.text.primary}
            />
            <FieldRow
              label="Recommendation"
              value={rudraksha?.recommend}
              labelColor={colors.text.secondary}
              valueColor={colors.text.primary}
            />
            <FieldRow
              label="Detail"
              value={rudraksha?.detail}
              labelColor={colors.text.secondary}
              valueColor={colors.text.primary}
            />
          </View>
        </Card>
      </View>
    );
  };

  return (
    <SafeAreaView
      style={[styles.safe, {backgroundColor: colors.background.primary}]}
      edges={['top', 'left', 'right']}>
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.background.primary,
            borderBottomColor: colors.border?.light || 'rgba(0,0,0,0.06)',
          },
        ]}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Icon
            name="arrow-back"
            size={22}
            color={colors.text.primary}
            library="MaterialIcons"
          />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text
            variant="h6"
            weight="semibold"
            numberOfLines={1}
            style={{color: colors.text.primary}}>
            {title}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        {renderBody()}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    padding: 6,
    marginRight: 4,
  },
  headerTextWrap: {
    flex: 1,
    paddingRight: 8,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  list: {
    gap: 12,
  },
  sectionTitle: {
    marginBottom: 4,
  },
  resultCard: {
    overflow: 'hidden',
    padding: 0,
    marginBottom: 4,
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    width: '100%',
  },
  summaryCard: {
    overflow: 'hidden',
    padding: 0,
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    width: '100%',
  },
  resultImage: {
    width: '100%',
    height: 180,
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  resultContent: {
    padding: 16,
    width: '100%',
  },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 12,
  },
  fieldRow: {
    marginBottom: 12,
  },
  fieldLabel: {
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    fontSize: 11,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  pujaTitle: {
    marginBottom: 12,
    marginTop: 4,
  },
  loadingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  loadingText: {
    marginTop: 12,
  },
});

export default React.memo(SuggestionCalculatorView);
