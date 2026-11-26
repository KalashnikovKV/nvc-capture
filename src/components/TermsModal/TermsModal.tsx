import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { t, type TranslationKey } from '@/res';

import { Button } from '../Button';
import { styles } from './TermsModal.styles';
import type { TermsModalProps } from './TermsModal.types';

const POINTS: TranslationKey[] = ['terms.ownPlace', 'terms.nothingPrivate', 'terms.kept'];

/**
 * The capture terms, on first launch and again when their text changes: the user answers for
 * what is in the frame. Agree works only with the box ticked; the screen has no other way out,
 * because nothing can be sent without the terms.
 */
export function TermsModal({ visible, onAccept }: TermsModalProps) {
  const [agreed, setAgreed] = useState(false);

  return (
    <Modal animationType="fade" visible={visible} presentationStyle="fullScreen">
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title} accessibilityRole="header">
            {t('terms.title')}
          </Text>
          <Text style={styles.lead}>{t('terms.lead')}</Text>
          {POINTS.map((key) => (
            <View key={key} style={styles.point}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.pointText}>{t(key)}</Text>
            </View>
          ))}
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={t('terms.agreeAccessibility')}
            accessibilityState={{ checked: agreed }}
            onPress={() => setAgreed((current) => !current)}
            style={styles.agreeRow}>
            <View style={[styles.box, agreed && styles.boxChecked]}>
              {agreed ? <Text style={styles.tick}>✓</Text> : null}
            </View>
            <Text style={styles.agreeText}>{t('terms.agreeLabel')}</Text>
          </Pressable>
          <Text style={styles.more}>{t('terms.more')}</Text>
        </ScrollView>
        <View style={styles.footer}>
          <Button label={t('terms.agree')} disabled={!agreed} onPress={onAccept} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}
