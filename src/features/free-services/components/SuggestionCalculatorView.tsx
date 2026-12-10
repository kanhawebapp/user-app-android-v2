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
import {
  useSuggestionCalculator,
  type RemedyCalculatorKind,
} from '../hooks/useSuggestionCalculator';
import {useLalKitab} from '../hooks/useLalKitab';
import {useKpCalculator} from '../hooks/useKpCalculator';
import KalsarpaDoshaView from './KalsarpaDoshaView';
import PitraDoshaView from './PitraDoshaView';
import SadeSatiView from './SadeSatiView';
import {
  getSuggestionCalculatorTitle,
  hasRudrakshaSuggestion,
  mapGemSuggestionCards,
  mapPujaSuggestionItems,
  type SuggestionCalculatorKind,
} from '../utils/suggestionCalculator';
import {
  isLalKitabDebtsEmpty,
  isLalKitabHousesEmpty,
  isLalKitabHoroscopeEmpty,
  isLalKitabPlanetsEmpty,
  resolveLalKitabInput,
  type LalKitabDebtView,
  type LalKitabHouseView,
  type LalKitabPlanetView,
  type LalKitabSignView,
} from '../utils/lalKitab';
import {
  isKpHousesEmpty,
  isKpPlanetsEmpty,
  type KpHouseView,
  type KpPlanetView,
} from '../utils/kpCalculator';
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
          weight="semibold"
          style={[styles.fieldLabel, {color: labelColor}]}>
          {label}
        </Text>
        <Text variant="bodySmall" style={[styles.fieldValue, {color: valueColor}]}>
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

const SectionHeading = React.memo(
  ({title, color}: {title: string; color: string}) => (
    <Text
      variant="h6"
      weight="semibold"
      style={[styles.sectionTitle, {color}]}>
      {title}
    </Text>
  ),
);

const LoadingBlock = React.memo(({color, textColor}: {color: string; textColor: string}) => (
  <View style={styles.loadingWrap}>
    <ActivityIndicator size="large" color={color} />
    <Text variant="caption" style={[styles.loadingText, {color: textColor}]}>
      Loading report...
    </Text>
  </View>
));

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
          label="Gemstone"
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
          label="Wear Finger"
          value={item.wear_finger}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Weight (Carat)"
          value={item.weight_caret}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Wear Metal"
          value={item.wear_metal}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Wear Day"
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
        </View>
        {item.title ? (
          <Text
            variant="body"
            weight="semibold"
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

const LalSignCard = React.memo(
  ({
    sign,
    textPrimary,
    textSecondary,
    textTertiary,
    badgeBackground,
    primaryColor,
  }: {
    sign: LalKitabSignView;
    textPrimary: string;
    textSecondary: string;
    textTertiary: string;
    badgeBackground: string;
    primaryColor: string;
  }) => (
    <Card style={styles.resultCard}>
      <View style={styles.resultContent}>
        <View style={styles.rowBetween}>
          <SectionBadge
            label={`Sign ${sign.signNumber}`}
            color={primaryColor}
            background={badgeBackground}
          />
        </View>
        <FieldRow
          label="Sign Name"
          value={sign.signName}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        {sign.isEmpty ? (
          <Text variant="bodySmall" style={{color: textTertiary}}>
            No planets in this sign.
          </Text>
        ) : (
          sign.placements.map(placement => (
            <View key={`${sign.key}-${placement.name}`} style={styles.placementBlock}>
              <FieldRow
                label="Planet"
                value={
                  placement.short
                    ? `${placement.name} (${placement.short})`
                    : placement.name
                }
                labelColor={textSecondary}
                valueColor={textPrimary}
              />
              <FieldRow
                label="Planet Degree"
                value={placement.degree}
                labelColor={textSecondary}
                valueColor={textPrimary}
              />
            </View>
          ))
        )}
      </View>
    </Card>
  ),
);

const LalDebtCard = React.memo(
  ({
    debt,
    textPrimary,
    textSecondary,
  }: {
    debt: LalKitabDebtView;
    textPrimary: string;
    textSecondary: string;
  }) => (
    <Card style={styles.resultCard}>
      <View style={styles.resultContent}>
        <Text
          variant="body"
          weight="semibold"
          style={{color: textPrimary, marginBottom: 8}}>
          {debt.name}
        </Text>
        <FieldRow
          label="Indications"
          value={debt.indications}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Events"
          value={debt.events}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        {debt.isEmpty ? (
          <Text variant="bodySmall" style={{color: textSecondary}}>
            No details available for this debt.
          </Text>
        ) : null}
      </View>
    </Card>
  ),
);

const LalHouseCard = React.memo(
  ({
    house,
    textPrimary,
    textSecondary,
  }: {
    house: LalKitabHouseView;
    textPrimary: string;
    textSecondary: string;
  }) => (
    <Card style={styles.resultCard}>
      <View style={styles.resultContent}>
        <FieldRow
          label="House"
          value={house.khanaNumber}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Maalik"
          value={house.maalik}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Pakka Ghar"
          value={house.pakkaGhar}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Kismat"
          value={house.kismat}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Soya"
          value={house.sleepingLabel}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Exalt"
          value={house.exalt.length ? house.exalt.join(', ') : null}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Debilitated"
          value={house.debilitated.length ? house.debilitated.join(', ') : null}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
      </View>
    </Card>
  ),
);

const LalPlanetCard = React.memo(
  ({
    planet,
    textPrimary,
    textSecondary,
  }: {
    planet: LalKitabPlanetView;
    textPrimary: string;
    textSecondary: string;
  }) => (
    <Card style={styles.resultCard}>
      <View style={styles.resultContent}>
        <FieldRow
          label="Planet Name"
          value={planet.planet}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Rashi"
          value={planet.rashi}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Position"
          value={planet.position}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Nature"
          value={planet.nature}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
      </View>
    </Card>
  ),
);

const KpPlanetCard = React.memo(
  ({
    planet,
    textPrimary,
    textSecondary,
    badgeBackground,
    primaryColor,
  }: {
    planet: KpPlanetView;
    textPrimary: string;
    textSecondary: string;
    badgeBackground: string;
    primaryColor: string;
  }) => (
    <Card style={styles.resultCard}>
      <View style={styles.resultContent}>
        <SectionBadge
          label={planet.name}
          color={primaryColor}
          background={badgeBackground}
        />
        <FieldRow
          label="Planet ID"
          value={planet.planetId}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Name"
          value={planet.name}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Degree"
          value={planet.degree}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Retro"
          value={planet.retro}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="House"
          value={planet.house}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Sign"
          value={planet.sign}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Sign Lord"
          value={planet.signLord}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Nakshatra"
          value={planet.nakshatra}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Nakshatra Lord"
          value={planet.nakshatraLord}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Charan"
          value={planet.charan}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        <FieldRow
          label="Sub Lord"
          value={planet.subLord}
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
      </View>
    </Card>
  ),
);

const KpHouseCard = React.memo(
  ({
    house,
    textPrimary,
    textSecondary,
    badgeBackground,
    primaryColor,
  }: {
    house: KpHouseView;
    textPrimary: string;
    textSecondary: string;
    badgeBackground: string;
    primaryColor: string;
  }) => (
    <Card style={styles.resultCard}>
      <View style={styles.resultContent}>
        <SectionBadge
          label={`House ${house.houseId}`}
          color={primaryColor}
          background={badgeBackground}
        />
        <FieldRow
          label="Significator planets"
          value={
            house.significators.length
              ? house.significators.join(', ')
              : null
          }
          labelColor={textSecondary}
          valueColor={textPrimary}
        />
        {house.isEmpty ? (
          <Text variant="bodySmall" style={{color: textSecondary}}>
            No significators for this house.
          </Text>
        ) : null}
      </View>
    </Card>
  ),
);

const SectionError = React.memo(
  ({
    message,
    onRetry,
  }: {
    message: string;
    onRetry: () => void;
  }) => (
    <ListStateView error errorText={message} onRetry={onRetry} />
  ),
);

/** Gem / Puja / Rudraksha body — keeps the original single-API hook. */
const RemedyCalculatorBody: React.FC<{
  calculatorKind: RemedyCalculatorKind;
  result: any;
}> = ({calculatorKind, result}) => {
  const theme = useTheme();
  const colors = theme.colors;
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
      <LoadingBlock
        color={colors.primary.main}
        textColor={colors.text.secondary}
      />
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
        <SectionHeading
          title="Gemstone Suggestions"
          color={colors.text.primary}
        />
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
        <SectionHeading title="Puja Suggestions" color={colors.text.primary} />
        {pujaSummary ? (
          <Card style={styles.summaryCard}>
            <View style={styles.resultContent}>
              <Text
                variant="caption"
                weight="semibold"
                style={{color: colors.primary.main, marginBottom: 6, textAlign: 'center'}}>
                Summary
              </Text>
              <Text variant="bodySmall" style={{color: colors.text.primary, textAlign: 'center'}}>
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
      <SectionHeading
        title="Rudraksha Suggestion"
        color={colors.text.primary}
      />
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

/** Lal Kitab — reuses useLalKitab + existing normalisers; all sections scroll. */
const LalKitabCalculatorBody: React.FC<{result: any}> = ({result}) => {
  const theme = useTheme();
  const colors = theme.colors;
  const badgeBackground = `${colors.primary.main}14`;
  const payload = useMemo(() => resolveLalKitabInput(result), [result]);

  const {data, loading, errors, missingDetails, reload} = useLalKitab(payload);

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
      <LoadingBlock
        color={colors.primary.main}
        textColor={colors.text.secondary}
      />
    );
  }

  const hasAnyData =
    !isLalKitabHoroscopeEmpty(data.horoscope) ||
    !isLalKitabDebtsEmpty(data.debts) ||
    !isLalKitabHousesEmpty(data.houses) ||
    !isLalKitabPlanetsEmpty(data.planets);

  const hasAnyError = Boolean(
    errors.horoscope || errors.debts || errors.houses || errors.planets,
  );

  if (!hasAnyData && hasAnyError) {
    return (
      <ListStateView
        error
        errorText="Failed to load Lal Kitab report."
        onRetry={reload}
      />
    );
  }

  if (!hasAnyData) {
    return (
      <ListStateView empty emptyText="No Lal Kitab data available." />
    );
  }

  return (
    <View style={styles.list}>
      <SectionHeading
        title="Lal Kitab Predictions"
        color={colors.text.primary}
      />
      {errors.horoscope ? (
        <SectionError
          message="Failed to load Lal Kitab predictions."
          onRetry={reload}
        />
      ) : isLalKitabHoroscopeEmpty(data.horoscope) ? (
        <ListStateView empty emptyText="No prediction data available." />
      ) : (
        data.horoscope!.map(sign => (
          <LalSignCard
            key={sign.key}
            sign={sign}
            textPrimary={colors.text.primary}
            textSecondary={colors.text.secondary}
            textTertiary={colors.text.tertiary}
            badgeBackground={badgeBackground}
            primaryColor={colors.primary.main}
          />
        ))
      )}

      <SectionHeading title="Lal Kitab Debts" color={colors.text.primary} />
      {errors.debts ? (
        <SectionError
          message="Failed to load Lal Kitab debts."
          onRetry={reload}
        />
      ) : isLalKitabDebtsEmpty(data.debts) ? (
        <ListStateView empty emptyText="No debt data available." />
      ) : (
        data.debts!.map(debt => (
          <LalDebtCard
            key={debt.key}
            debt={debt}
            textPrimary={colors.text.primary}
            textSecondary={colors.text.secondary}
          />
        ))
      )}

      <SectionHeading title="Lal Kitab Houses" color={colors.text.primary} />
      {errors.houses ? (
        <SectionError
          message="Failed to load Lal Kitab houses."
          onRetry={reload}
        />
      ) : isLalKitabHousesEmpty(data.houses) ? (
        <ListStateView empty emptyText="No house data available." />
      ) : (
        data.houses!.map(house => (
          <LalHouseCard
            key={house.key}
            house={house}
            textPrimary={colors.text.primary}
            textSecondary={colors.text.secondary}
          />
        ))
      )}

      <SectionHeading title="Lal Kitab Planets" color={colors.text.primary} />
      {errors.planets ? (
        <SectionError
          message="Failed to load Lal Kitab planets."
          onRetry={reload}
        />
      ) : isLalKitabPlanetsEmpty(data.planets) ? (
        <ListStateView empty emptyText="No planet data available." />
      ) : (
        data.planets!.map(planet => (
          <LalPlanetCard
            key={planet.key}
            planet={planet}
            textPrimary={colors.text.primary}
            textSecondary={colors.text.secondary}
          />
        ))
      )}
    </View>
  );
};

/** KP — planets + house significators from live API responses. */
const KpCalculatorBody: React.FC<{result: any}> = ({result}) => {
  const theme = useTheme();
  const colors = theme.colors;
  const badgeBackground = `${colors.primary.main}14`;

  const {data, loading, errors, missingDetails, reload, isAllEmpty} =
    useKpCalculator(result);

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
      <LoadingBlock
        color={colors.primary.main}
        textColor={colors.text.secondary}
      />
    );
  }

  const hasAnyError = Boolean(errors.planets || errors.houses);

  if (isAllEmpty && hasAnyError) {
    return (
      <ListStateView
        error
        errorText="Failed to load KP report."
        onRetry={reload}
      />
    );
  }

  if (isAllEmpty) {
    return <ListStateView empty emptyText="No KP data available." />;
  }

  return (
    <View style={styles.list}>
      <SectionHeading title="KP Planets" color={colors.text.primary} />
      {errors.planets ? (
        <SectionError message="Failed to load KP planets." onRetry={reload} />
      ) : isKpPlanetsEmpty(data.planets) ? (
        <ListStateView empty emptyText="No KP planet data available." />
      ) : (
        data.planets!.map(planet => (
          <KpPlanetCard
            key={planet.key}
            planet={planet}
            textPrimary={colors.text.primary}
            textSecondary={colors.text.secondary}
            badgeBackground={badgeBackground}
            primaryColor={colors.primary.main}
          />
        ))
      )}

      <SectionHeading
        title="KP Houses Significators"
        color={colors.text.primary}
      />
      {errors.houses ? (
        <SectionError
          message="Failed to load KP house significators."
          onRetry={reload}
        />
      ) : isKpHousesEmpty(data.houses) ? (
        <ListStateView empty emptyText="No KP house significators available." />
      ) : (
        data.houses!.map(house => (
          <KpHouseCard
            key={house.key}
            house={house}
            textPrimary={colors.text.primary}
            textSecondary={colors.text.secondary}
            badgeBackground={badgeBackground}
            primaryColor={colors.primary.main}
          />
        ))
      )}
    </View>
  );
};

const SuggestionCalculatorView: React.FC<SuggestionCalculatorViewProps> = ({
  result,
  calculatorKind,
  serviceTitle,
  onBack,
}) => {
  const theme = useTheme();
  const colors = theme.colors;
  const title = serviceTitle || getSuggestionCalculatorTitle(calculatorKind);

  const renderBody = () => {
    if (calculatorKind === 'lalkitab') {
      return <LalKitabCalculatorBody result={result} />;
    }
    if (calculatorKind === 'kp') {
      return <KpCalculatorBody result={result} />;
    }
    if (calculatorKind === 'kaalsarp') {
      return <KalsarpaDoshaView result={result} serviceTitle={serviceTitle} onBack={onBack} />;
    }
    if (calculatorKind === 'pitradosha') {
      return <PitraDoshaView result={result} serviceTitle={serviceTitle} onBack={onBack} />;
    }
    if (calculatorKind === 'sadhesati') {
      return (
        <SadeSatiView
          result={result}
          serviceTitle={serviceTitle}
          onBack={onBack}
        />
      );
    }
    return (
      <RemedyCalculatorBody
        calculatorKind={calculatorKind}
        result={result}
      />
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
    marginTop: 8,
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
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  fieldLabel: {
    flex: 1,
    marginRight: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    fontSize: 11,
  },
  fieldValue: {
    flex: 1.2,
    textAlign: 'right',
    lineHeight: 18,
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
  placementBlock: {
    marginBottom: 4,
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(0,0,0,0.06)',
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
