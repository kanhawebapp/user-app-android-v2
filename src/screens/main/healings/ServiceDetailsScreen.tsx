import React, { useMemo, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';

import { Text } from '../../../components/Text';
import { colors } from '../../../theme';
import { API_BASE_URL } from '../../../constants/api.constants';
import { GoBack } from '../../../components';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGetService } from '../../../services/api/healingServices/getService/useGetService';
import type {
  ServiceBenefit,
  ServiceFAQ,
  ServiceTestimonial,
} from '../../../services/api/healingServices/getServices/services.types';
import ServiceBookingDetailsModal from './components/ServiceBookingDetailsModal';

const BASE_IMAGE_URL = API_BASE_URL.DEVELOPMENT;
const GST_PERCENTAGE = 18;

interface Service {
  id: string;
  name: string;
  slug?: string;
  image?: string;
  description?: string;
  longText?: string;
  price: number;
  category?: {
    name: string;
  };
}

interface ServiceDetailsScreenProps {
  service: Service | null;
  onBack: () => void;
  /**
   * Called with the id of the booking created by `submitBooking`, so the
   * healing flow can carry it forward to the Payment Screen (coupon
   * verification, astrologer assignment, payment order).
   */
  onConfirmBooking: (bookingId: string) => void;
}

const ServiceDetailsScreen: React.FC<ServiceDetailsScreenProps> = ({
  service,
  onBack,
  onConfirmBooking,
}) => {
  const insets = useSafeAreaInsets();
  const [showDetailsForm, setShowDetailsForm] = useState(false);
  const [expandedFaqIndex, setExpandedFaqIndex] = useState<number | null>(null);

  const {
    service: fetchedService,
    loading: serviceLoading,
  } = useGetService(service?.slug);

  const displayService = fetchedService ?? service;

  const highlights = useMemo(
    () =>
      (fetchedService?.highlights ?? []).filter(
        (item): item is string => typeof item === 'string' && item.trim().length > 0,
      ),
    [fetchedService?.highlights],
  );

  const benefits = useMemo(
    () =>
      (fetchedService?.benefits ?? []).filter(
        (item): item is ServiceBenefit =>
          !!item &&
          typeof item.title === 'string' &&
          item.title.trim().length > 0,
      ),
    [fetchedService?.benefits],
  );

  const howItWorks = useMemo(
    () =>
      (fetchedService?.howItWorks ?? []).filter(
        (item): item is string => typeof item === 'string' && item.trim().length > 0,
      ),
    [fetchedService?.howItWorks],
  );

  const faqs = useMemo(
    () =>
      (fetchedService?.faqs ?? []).filter(
        (item): item is ServiceFAQ =>
          !!item &&
          typeof item.question === 'string' &&
          item.question.trim().length > 0,
      ),
    [fetchedService?.faqs],
  );

  const testimonials = useMemo(
    () =>
      (fetchedService?.testimonials ?? []).filter(
        (item): item is ServiceTestimonial =>
          !!item &&
          typeof item.content === 'string' &&
          item.content.trim().length > 0,
      ),
    [fetchedService?.testimonials],
  );

  if (!service || !displayService) {
    return null;
  }

  const gstAmount = (displayService.price * GST_PERCENTAGE) / 100;
  const totalPrice = displayService.price + gstAmount;

  /**
   * "Confirm Booking" opens the user details form. Booking creation
   * (`CreateServiceBooking`) runs after the user submits that form.
   */
  const handleConfirmBooking = () => {
    setShowDetailsForm(true);
  };

  const toggleFaq = (index: number) => {
    setExpandedFaqIndex(prev => (prev === index ? null : index));
  };

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: 120,
        }}>
        {/* Hero Section */}
        <GoBack onBack={onBack} title="Booking Details" />

        <View style={styles.heroContainer}>
          <Image
            source={{
              uri: `${BASE_IMAGE_URL}${displayService.image}`,
            }}
            style={styles.heroImage}
            resizeMode="cover"
          />

          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.2)', 'rgba(0,0,0,0.85)']}
            style={styles.gradient}
          />

          {/* <View style={styles.backButtonWrapper}>
          </View> */}

          <View style={styles.heroContent}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryText} weight="medium">
                {displayService.category?.name}
              </Text>
            </View>

            <Text style={styles.heroTitle} weight="semibold">
              {displayService.name}
            </Text>

            <Text style={styles.heroPrice} weight="semibold">
              ₹{displayService.price}
            </Text>
          </View>
        </View>

        {/* Content */}

        <View style={styles.content}>
          {/* Overview Card */}

          <View style={styles.card}>
            <Text style={styles.cardTitle} weight="semibold">
              About Service
            </Text>

            <Text style={styles.description}>
              {displayService.description || 'No description available'}
            </Text>
          </View>

          {/* Detailed Information */}

          {!!displayService.longText && (
            <View style={styles.card}>
              <Text style={styles.cardTitle} weight="semibold">
                Detailed Information
              </Text>

              <Text style={styles.longText}>{displayService.longText}</Text>
            </View>
          )}


          {serviceLoading && !fetchedService ? (
            <View style={styles.sectionLoader}>
              <ActivityIndicator color={colors.primary.main} />
            </View>
          ) : null}

          {/* Service Highlights & Key Benefits */}

          {(highlights.length > 0 || benefits.length > 0) && (
            <View style={styles.card}>
              <Text style={styles.cardTitle} weight="semibold">
                Service Highlights & Key Benefits
              </Text>

              {highlights.map((item, index) => (
                <View key={`highlight-${index}`} style={styles.highlightItem}>
                  <Text style={styles.highlightText}>
                    <Text style={{ color: colors.primary.main }}>✓</Text>{' '}
                    {item.trim()}
                  </Text>
                </View>
              ))}

              {benefits.map((benefit, index) => (
                <View
                  key={`benefit-${index}`}
                  style={[
                    styles.benefitCard,
                    index === 0 && highlights.length > 0
                      ? styles.benefitCardFirst
                      : null,
                  ]}>
                  <Text style={styles.benefitTitle} weight="semibold">
                    {benefit.title.trim()}
                  </Text>
                  {!!benefit.description?.trim() && (
                    <Text style={styles.benefitDescription}>
                      {benefit.description.trim()}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          )}

          {/* How It Works */}

          {howItWorks.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle} weight="semibold">
                How It Works
              </Text>

              {howItWorks.map((step, index) => (
                <View key={`how-${index}`} style={styles.stepRow}>
                  <View style={styles.stepBadge}>
                    <Text style={styles.stepBadgeText} weight="semibold">
                      {index + 1}
                    </Text>
                  </View>
                  <Text style={styles.stepText}>{step.trim()}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Frequently Asked Questions */}

          {faqs.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle} weight="semibold">
                Frequently Asked Questions
              </Text>

              {faqs.map((faq, index) => {
                const expanded = expandedFaqIndex === index;
                return (
                  <View
                    key={`faq-${index}`}
                    style={[
                      styles.faqItem,
                      expanded ? styles.faqItemExpanded : null,
                    ]}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => toggleFaq(index)}
                      style={styles.faqHeader}>
                      <Text
                        style={
                          expanded
                            ? [styles.faqQuestion, styles.faqQuestionExpanded]
                            : styles.faqQuestion
                        }
                        weight="semibold">
                        {faq.question.trim()}
                      </Text>
                      <Text
                        style={
                          expanded
                            ? [styles.faqToggle, styles.faqToggleExpanded]
                            : styles.faqToggle
                        }
                        weight="semibold">
                        {expanded ? '−' : '+'}
                      </Text>
                    </TouchableOpacity>
                    {expanded && !!faq.answer?.trim() && (
                      <Text style={styles.faqAnswer}>{faq.answer.trim()}</Text>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {/* Client Testimonials */}

          {testimonials.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle} weight="semibold">
                Client Testimonials
              </Text>

              {testimonials.map((testimonial, index) => (
                <View
                  key={`testimonial-${index}`}
                  style={[
                    styles.testimonialCard,
                    index === testimonials.length - 1
                      ? styles.testimonialCardLast
                      : null,
                  ]}>
                  <Text style={styles.testimonialContent}>
                    “{testimonial.content.trim()}”
                  </Text>
                  {!!testimonial.clientName?.trim() && (
                    <Text style={styles.testimonialClient} weight="medium">
                      — {testimonial.clientName.trim()}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          )}

          {/* Pricing Card */}

          <View style={styles.priceCard}>
            <View style={styles.priceRow}>
              <Text style={styles.priceLabel} weight="medium">
                Service Price
              </Text>

              <Text style={styles.priceRowValue} weight="medium">
                ₹{displayService.price}
              </Text>
            </View>

            <View style={styles.priceDivider} />

            <View style={styles.priceRow}>
              <Text style={styles.priceLabel} weight="medium">
                GST ({GST_PERCENTAGE}%)
              </Text>

              <Text style={styles.priceRowValue} weight="medium">
                ₹{gstAmount.toFixed(2)}
              </Text>
            </View>

            <View style={styles.priceDivider} />

            <View style={styles.priceRow}>
              <Text style={styles.priceTotalLabel} weight="semibold">
                Total Price
              </Text>

              <Text style={styles.priceValue} weight="semibold">
                ₹{totalPrice.toFixed(2)}
              </Text>
            </View>

            <Text style={styles.priceNote}>One-time service booking fee</Text>
          </View>

        </View>
      </ScrollView>

      {/* Sticky Footer */}

      <View
        style={[
          styles.footer,
          {
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}>
        <View>
          <Text style={styles.footerLabel}>Total Price</Text>

          <Text style={styles.footerPrice} weight="semibold">
            ₹{totalPrice.toFixed(2)}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.confirmButton}
          onPress={handleConfirmBooking}
          activeOpacity={0.7}>
          <Text style={styles.confirmButtonText} weight="semibold">
            Confirm Booking
          </Text>
        </TouchableOpacity>
      </View>

      <ServiceBookingDetailsModal
        visible={showDetailsForm}
        serviceId={displayService.id}
        onClose={() => setShowDetailsForm(false)}
        onBookingCreated={onConfirmBooking}
      />
    </View>
  );
};

export default ServiceDetailsScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FC',
  },

  heroContainer: {
    height: 340,
    position: 'relative',
  },

  heroImage: {
    width: '100%',
    height: '100%',
  },

  gradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },

  backButtonWrapper: {
    position: 'absolute',
    // top: 10,
    left: 0,
    right: 0,
    zIndex: 10,
  },

  heroContent: {
    position: 'absolute',
    bottom: 25,
    left: 20,
    right: 20,
  },

  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 12,
  },

  categoryText: {
    color: '#FFF',
    fontSize: 13,
  },

  heroTitle: {
    fontSize: 22,
    color: '#FFF',
    marginBottom: 8,
  },

  heroPrice: {
    fontSize: 20,
    color: '#FFF',
  },

  content: {
    padding: 16,
  },

  sectionLoader: {
    alignItems: 'center',
    marginBottom: 16,
  },

  card: {
    backgroundColor: '#FFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    elevation: 3,
  },

  cardTitle: {
    fontSize: 18,
    color: '#1F1F2E',
    marginBottom: 14,
  },

  description: {
    fontSize: 15,
    color: '#666',
  },

  longText: {
    fontSize: 15,
    color: '#555',
  },

  highlightItem: {
    paddingVertical: 8,
  },

  highlightText: {
    fontSize: 15,
    color: '#444',
  },

  benefitCard: {
    marginTop: 12,
    backgroundColor: '#F7F8FC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#ECECEC',
  },

  benefitCardFirst: {
    marginTop: 16,
  },

  benefitTitle: {
    fontSize: 15,
    color: '#1F1F2E',
    marginBottom: 6,
  },

  benefitDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },

  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
  },

  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary.main,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 1,
  },

  stepBadgeText: {
    color: '#FFF',
    fontSize: 13,
  },

  stepText: {
    flex: 1,
    fontSize: 15,
    color: '#444',
    lineHeight: 22,
  },

  faqItem: {
    borderWidth: 1,
    borderColor: '#ECECEC',
    borderRadius: 14,
    marginBottom: 10,
    overflow: 'hidden',
    backgroundColor: '#F7F8FC',
  },

  faqItemExpanded: {
    borderColor: colors.primary.main,
    borderLeftWidth: 4,
  },

  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },

  faqQuestion: {
    flex: 1,
    fontSize: 14,
    color: '#1F1F2E',
    paddingRight: 12,
  },

  faqQuestionExpanded: {
    color: colors.primary.main,
  },

  faqToggle: {
    fontSize: 22,
    color: colors.primary.main,
    width: 24,
    textAlign: 'center',
  },

  faqToggleExpanded: {
    color: colors.primary.main,
  },

  faqAnswer: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },

  testimonialCard: {
    backgroundColor: '#F7F8FC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#ECECEC',
    marginBottom: 12,
  },

  testimonialCardLast: {
    marginBottom: 0,
  },

  testimonialContent: {
    fontSize: 14,
    color: '#444',
    lineHeight: 21,
    fontStyle: 'italic',
  },

  testimonialClient: {
    marginTop: 10,
    fontSize: 13,
    color: colors.primary.main,
  },

  priceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 22,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#ECECEC',
  },

  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },

  priceRowValue: {
    color: '#1F1F2E',
    fontSize: 16,
  },

  priceDivider: {
    height: 1,
    backgroundColor: '#EFEFEF',
    marginVertical: 8,
  },

  priceLabel: {
    color: '#777',
    fontSize: 14,
  },

  priceTotalLabel: {
    color: '#1F1F2E',
    fontSize: 16,
  },

  priceValue: {
    fontSize: 22,
    color: colors.primary.main,
  },

  priceNote: {
    marginTop: 12,
    color: '#888',
    fontSize: 13,
    textAlign: 'center',
  },

  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,

    backgroundColor: '#FFF',

    paddingHorizontal: 20,
    paddingVertical: 16,

    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',

    borderTopWidth: 1,
    borderTopColor: '#EEE',

    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: {
      width: 0,
      height: -4,
    },

    elevation: 10,
  },

  footerLabel: {
    color: '#777',
    fontSize: 13,
  },

  footerPrice: {
    color: colors.primary.main,
    fontSize: 24,
  },

  confirmButton: {
    backgroundColor: colors.primary.main,
    paddingHorizontal: 28,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    minWidth: 160,
  },

  confirmButtonText: {
    color: '#FFF',
    fontSize: 15,
  },
});
