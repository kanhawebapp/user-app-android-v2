/**
 * AstrologerCard Styles
 */

import { StyleSheet } from 'react-native';
import { colors } from '../../../../../theme';



export const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    elevation: 1,
    backgroundColor: colors.common.white,
    overflow: 'visible',
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  // Orange pill on the name row (matches shared UI)
  tagBadge: {
    backgroundColor: '#F5A623',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    flexShrink: 0,
    maxWidth: '55%',
    // Sit flush on the card's right edge (skip Chat/Call column:
    // actionButton 48 + gap 12 + actionButton 48 + marginLeft 4)
    marginRight: -(48 + 12 + 48 + 4),
  },
  tagText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    includeFontPadding: false,
  },
  avatarContainer: {
    width: 68,
    alignItems: 'center',
    flexShrink: 0,
    alignSelf:"center"
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EDE7F6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    padding: 2,
    borderColor: colors.primary.main,
    overflow: 'hidden',
  },
  avatarImage: {
    height: '100%',
    width: '100%',
    borderRadius: 50,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F2C94C',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 10,
    gap: 2,
    zIndex: 1,
    minWidth: 52,
  },
  ratingBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  ratingBadgeStar: {
    fontSize: 10,
    color: '#1A1A1A',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#4CAF50',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  offlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#9E9E9E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  busyIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FF9800',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  infoContainer: {
    flex: 1,
    marginLeft: 10,
    minWidth: 0,
    justifyContent: 'flex-start',
    overflow: 'visible',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minWidth: 0,
    zIndex: 2,
    overflow: 'visible',
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#2D1B4E',
    flexShrink: 1,
    flex: 1,
    minWidth: 0,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 2,
    gap: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starIcon: {
    fontSize: 12,
    lineHeight: 16,
    marginRight: 3,
    includeFontPadding: false,
  },
  rating: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
    color: '#5a5a5a',
    includeFontPadding: false,
  },
  reviewCount: {
    fontSize: 12,
    color: '#666666',
    marginLeft: 2,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 4,
    flexWrap: 'nowrap',
  },
  statsText: {
    fontSize: 12,
    lineHeight: 16,
    color: '#5a5a5a',
    flexShrink: 1,
    includeFontPadding: false,
  },
  statsSeparator: {
    fontSize: 12,
    lineHeight: 16,
    color: '#C5C5D0',
    marginHorizontal: 6,
    includeFontPadding: false,
  },
  experienceContainer: {
    marginTop: 4,
  },
  experience: {
    fontSize: 13,
    color: '#666666',
    marginTop: 3,
  },
  languageContainer: {
    marginTop: 3,
  },
  language: {
    fontSize: 13,
    color: '#5a5a5a',
  },
  skillsText: {
    fontSize: 13,
    color: '#5a5a5a',
    marginTop: 2,
  },
  ratingDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#FFF8E1',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FFE082',
  },
  ratingDisplayStar: {
    fontSize: 14,
    marginRight: 4,
    includeFontPadding: false,
  },
  ratingDisplayValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F57C00',
    includeFontPadding: false,
  },
  ratingDisplayLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#F57C00',
    marginLeft: 2,
    includeFontPadding: false,
  },
  priceRow: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 12,
  },
  priceItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priceLabel: {
    fontSize: 12,
    color: '#666666',
    marginRight: 4,
  },
  priceValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#5B2CA5',
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    gap: 6,
  },
  skillBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#EDE7F6',
  },
  skillText: {
    fontSize: 12,
    color: '#6200EE',
    fontWeight: '500',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    gap: 20,
  },
  priceBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  currentPrice: {
    fontSize: 15,
    fontWeight: '700',
    color: 'red',
  },
  oldPrice: {
    fontSize: 13,
    color: '#5a5a5a',
    textDecorationLine: 'line-through',
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    alignSelf: 'flex-end',
    gap: 12,
    flexShrink: 0,
    marginLeft: 4,
  },
  actionButton: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  chatButton: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  chatButtonDisabled: {
    opacity: 0.6,
  },
  callButton: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  callButtonDisabled: {
    opacity: 0.6,
  },
  actionIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  actionIcon: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonIcon: {
    marginRight: 6,
  },
  buttonText: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 13,
    includeFontPadding: false,
  },
  chatButtonText: {
    color: '#FFFFFF',
  },
  callButtonText: {
    color: '#6102e6',
  },
  callButtonTextDisabled: {
    color: '#9E9E9E',
  },
  profileButton: {
    marginTop: 10,
    alignItems: 'center',
    paddingVertical: 8,
  },
  profileButtonText: {
    fontSize: 14,
    color: 'rgb(98, 0, 238)',
    fontWeight: '500',
  },
});

export default styles;
