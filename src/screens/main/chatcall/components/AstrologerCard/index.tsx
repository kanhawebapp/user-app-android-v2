import React from 'react';
import { View, TouchableOpacity, Text, Image, Pressable } from 'react-native';
import { useTheme } from '../../../../../theme';
import { AstrologerCardProps } from './types';
import { styles } from './styles';
import { AstrologerAvailability } from '../../types';
import {
  CHAT_CALL_LABELS,
  DEFAULTS,
} from '../../../../../constants/app.constants';
import { Card } from '../../../../../components';
import { Icon } from '../../../../../components/Icon';
import images from '../../../../../assets/images';
import { API_BASE_URL } from '../../../../../constants/api.constants';
import { getAstrologerPrice, isFreeCurrentPrice } from '../../../astrologerProfile/utils/astrologerPricing';
import {
  getAstrologerStatus,
  OFFLINE_STATUS_COLOR,
} from '../../../chat/utils/astrologerStatus';

/** Soften offline red fill slightly; keep the same shade. */
const getActionBackgroundColor = (backgroundColor: string): string =>
  backgroundColor === OFFLINE_STATUS_COLOR
    ? 'rgba(239, 68, 68, 0.7)'
    : backgroundColor;

/** GraphQL `tags` is a String; also tolerate array/null/empty at runtime. */
const resolveAstrologerTag = (
  tags?: string | string[] | null,
): string | null => {
  if (tags == null) {
    return null;
  }
  if (Array.isArray(tags)) {
    const first = tags.find(
      tag => typeof tag === 'string' && tag.trim().length > 0,
    );
    return first ? first.trim() : null;
  }
  if (typeof tags === 'string') {
    const trimmed = tags.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
};

const getAvailabilityColor = (
  availability: AstrologerAvailability,
  colors: any,
): string => {
  switch (availability) {
    case 'online':
      return colors.success.main;
    case 'busy':
    case 'on_call':
      return colors.warning.main;
    case 'offline':
    default:
      return colors.common.gray[500];
  }
};

const getAvailabilityIndicatorStyle = (
  availability: AstrologerAvailability,
): 'onlineIndicator' | 'offlineIndicator' | 'busyIndicator' => {
  switch (availability) {
    case 'online':
      return 'onlineIndicator';
    case 'busy':
    case 'on_call':
      return 'busyIndicator';
    case 'offline':
    default:
      return 'offlineIndicator';
  }
};


export const AstrologerCard: React.FC<AstrologerCardProps> = ({
  astrologer,
  activeTab,
  onChatPress,
  onCallPress,
  onProfilePress,
  onCardPress,
}) => {
  const theme = useTheme();
  const colors = theme.colors;

  const {
    rating,
    reviewCount,
    experience,
    languages,
    skills,
    availability,
    isAvailableForChat,
    isAvailableForCall,
    totalSessions,
  } = astrologer;
  const indicatorStyle = getAvailabilityIndicatorStyle(availability);

  const availabilityColor = getAvailabilityColor(availability, colors);
  const {
    color: displayIndicatorColor,
    statusLabel,
    canChat,
    canCall,
    getActionColors,
  } = getAstrologerStatus(astrologer);

  const chatActionColors = getActionColors(canChat);
  const callActionColors = getActionColors(canCall);

  const profileImage = astrologer.profilePic
    ? {
      uri: astrologer.profilePic.startsWith('http')
        ? astrologer.profilePic
        : `${API_BASE_URL.DEVELOPMENT}${astrologer.profilePic}`,
    }
    : images.Logo;

  const chatPriceData = getAstrologerPrice(astrologer, 'CHAT');
  const callPriceData = getAstrologerPrice(astrologer, 'CALL');

  const displayPriceData =
    activeTab === 'call' ? callPriceData : chatPriceData;
  const displayRate = displayPriceData.currentPrice;
  const displayOldPrice = displayPriceData.oldPrice;

  const languagesDisplay = languages.slice(0, 3).join(', ');
  const skillsDisplay = skills.slice(0, 2).join(', ');
  const displayTag = resolveAstrologerTag(astrologer.tags);

  return (
    <Pressable onPress={() => onCardPress?.(astrologer)}>
      <Card style={[styles.card]}>
        <View style={styles.cardContent}>
          {/* Left: Avatar + Rating */}
          <View style={styles.avatarContainer}>
            <View
              style={[
                styles.avatar,
                { backgroundColor: colors.primary.light + '20' },
              ]}>
              <Image
                source={profileImage}
                style={styles.avatarImage}
              />
            </View>

            {/* <View style={styles.ratingBadge}>
              <Text style={styles.ratingBadgeText}>
                {rating.toFixed(2)}
              </Text>
              <Text style={styles.ratingBadgeStar}>★</Text>
            </View> */}
          </View>

          {/* Middle: Info */}
          <View style={styles.infoContainer}>
            <View style={styles.nameRow}>
              <Text
                style={[styles.name, { color: colors.primary.main }]}
                numberOfLines={1}
                ellipsizeMode="tail">
                {astrologer.displayName || astrologer.name || 'Astrologer'}
              </Text>
              {!!displayTag && (
                <View style={styles.tagBadge}>
                  <Text style={styles.tagText} numberOfLines={1}>
                    {displayTag}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.statusContainer}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: displayIndicatorColor },
                ]}
              />
              <Text style={[styles.statusText, { color: displayIndicatorColor }]}>
                {statusLabel}
              </Text>
            </View>


            <View style={styles.statsRow}>
              <Text style={styles.statsText} numberOfLines={1}>
                {CHAT_CALL_LABELS.CARD_EXPERIENCE} {experience}
              </Text>
              <Text style={styles.statsSeparator}>|</Text>
              <Text style={styles.statsText} numberOfLines={1}>
                {totalSessions ?? 0} Orders
              </Text>
            </View>


            {skillsDisplay.length > 0 && (
              <Text style={styles.skillsText} numberOfLines={1}>
                {skillsDisplay}
                {skills.length > 2 ? '...' : ''}
              </Text>
            )}

            <View style={styles.languageContainer}>
              <Text
                style={styles.language}
                numberOfLines={1}>
                {languagesDisplay}
                {languages.length > 3 ? '...' : ''}
              </Text>
            </View>

            {/* Rating Display */}
            <View style={styles.ratingDisplay}>
              <Text style={styles.ratingDisplayStar}>⭐</Text>
              <Text style={styles.ratingDisplayValue}>{rating.toFixed(1)}</Text>
              <Text style={styles.ratingDisplayLabel}>Rating</Text>
            </View>


            <View style={styles.priceBlock}>
              {isFreeCurrentPrice(displayRate) ? (
                <Text style={[styles.currentPrice, { color: colors.primary.main }]}>
                  Free
                </Text>
              ) : (
                <Text style={styles.currentPrice}>
                  {DEFAULTS.CURRENCY}
                  {displayRate}
                  {CHAT_CALL_LABELS.CARD_PER_MINUTE}
                </Text>
              )}
              {!!displayOldPrice && !isFreeCurrentPrice(displayRate) && (
                <Text style={styles.oldPrice}>
                  {DEFAULTS.CURRENCY}
                  {displayOldPrice}
                  {CHAT_CALL_LABELS.CARD_PER_MINUTE}
                </Text>
              )}
            </View>
          </View>

          {/* Chat + Call row */}
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => {
                if (canChat) {
                  onChatPress?.(astrologer);
                }
              }}
              disabled={!canChat}
              activeOpacity={0.7}>
              <View
                style={[
                  styles.actionIconCircle,
                  {
                    borderWidth: 0,
                    backgroundColor: getActionBackgroundColor(
                      chatActionColors.backgroundColor,
                    ),
                  },
                ]}>
                <Icon
                  name="chatbubbles"
                  size={20}
                  color={chatActionColors.onBackgroundColor}
                  library="Ionicons"
                  style={styles.actionIcon}
                />
              </View>
              <Text
                style={[
                  styles.buttonText,
                  { color: chatActionColors.backgroundColor },
                ]}>
                {CHAT_CALL_LABELS.CARD_CHAT}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => {
                if (canCall) {
                  onCallPress?.(astrologer);
                }
              }}
              disabled={!canCall}
              activeOpacity={0.7}>
              <View
                style={[
                  styles.actionIconCircle,
                  {
                    borderWidth: 0,
                    backgroundColor: getActionBackgroundColor(
                      callActionColors.backgroundColor,
                    ),
                  },
                ]}>
                <Icon
                  name="call"
                  size={20}
                  color={callActionColors.onBackgroundColor}
                  library="Ionicons"
                  style={styles.actionIcon}
                />
              </View>
              <Text
                style={[
                  styles.buttonText,
                  { color: callActionColors.backgroundColor },
                ]}>
                {CHAT_CALL_LABELS.CARD_CALL}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Card>
    </Pressable>
  );
};

export default AstrologerCard;
