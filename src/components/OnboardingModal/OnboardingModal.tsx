import { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Modal,
  Pressable,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { markOnboardingComplete } from '@/data';
import { t } from '@/res';

import { Button } from '../Button';
import { SLIDES } from './OnboardingModal.constants';
import { styles } from './OnboardingModal.styles';
import type { OnboardingModalProps, OnboardingSlide } from './OnboardingModal.types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/** Three slides on the first launch: find a spot, walk around it, get the map. */
export function OnboardingModal({ visible, onComplete }: OnboardingModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<FlatList<OnboardingSlide>>(null);
  const isLast = activeIndex === SLIDES.length - 1;

  const finish = async () => {
    // If the flag cannot be saved, the introduction still closes and shows again next launch.
    await markOnboardingComplete().catch(() => undefined);
    onComplete();
  };

  const handleNext = () => {
    if (isLast) {
      void finish();
      return;
    }
    const next = activeIndex + 1;
    listRef.current?.scrollToIndex({ index: next, animated: true });
    setActiveIndex(next);
  };

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    if (index !== activeIndex) {
      setActiveIndex(index);
    }
  };

  return (
    <Modal animationType="fade" visible={visible} presentationStyle="fullScreen">
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('onboarding.skipAccessibility')}
            onPress={() => void finish()}
            style={styles.skipButton}>
            <Text style={styles.skipText}>{t('onboarding.skip')}</Text>
          </Pressable>
        </View>

        <FlatList
          ref={listRef}
          data={SLIDES}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(slide) => slide.title}
          onMomentumScrollEnd={handleScrollEnd}
          renderItem={({ item }) => (
            <View style={[styles.slide, { width: SCREEN_WIDTH }]}>
              <View style={styles.emojiCircle}>
                <Text style={styles.emoji}>{item.emoji}</Text>
              </View>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.body}>{item.body}</Text>
            </View>
          )}
        />

        <View style={styles.footer}>
          <View style={styles.dots}>
            {SLIDES.map((slide, index) => (
              <View
                key={slide.title}
                style={[styles.dot, index === activeIndex && styles.dotActive]}
              />
            ))}
          </View>

          <Button
            label={isLast ? t('onboarding.start') : t('onboarding.next')}
            accessibilityLabel={t('onboarding.nextAccessibility')}
            onPress={handleNext}
            style={styles.nextButton}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}
