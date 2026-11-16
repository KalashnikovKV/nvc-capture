import { Text, View } from 'react-native';

import { getWizardStepIndex, WIZARD_STEPS } from '@/data';

import { styles } from './WizardProgress.styles';
import type { WizardProgressProps } from './WizardProgress.types';

export function WizardProgress({ activeStep }: WizardProgressProps) {
  const activeIndex = getWizardStepIndex(activeStep);

  return (
    <View style={styles.container}>
      {WIZARD_STEPS.map((step, index) => {
        const isDone = index < activeIndex;
        const isActive = index === activeIndex;

        return (
          <View key={step.id} style={styles.stepRow}>
            <View style={styles.stepTrack}>
              {index > 0 ? (
                <View style={[styles.connector, isDone && styles.connectorDone]} />
              ) : null}
              <View
                style={[
                  styles.dot,
                  isDone && styles.dotDone,
                  isActive && styles.dotActive,
                ]}>
                {isDone ? (
                  <Text style={styles.checkmark}>✓</Text>
                ) : (
                  <Text style={[styles.dotNumber, isActive && styles.dotNumberActive]}>
                    {index + 1}
                  </Text>
                )}
              </View>
              {index < WIZARD_STEPS.length - 1 ? (
                <View
                  style={[
                    styles.connector,
                    styles.connectorRight,
                    isDone && styles.connectorDone,
                  ]}
                />
              ) : null}
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]}>{step.label}</Text>
          </View>
        );
      })}
    </View>
  );
}
