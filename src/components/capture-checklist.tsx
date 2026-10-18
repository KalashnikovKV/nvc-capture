// Мёртвый код: файл никуда не импортируется. Оставлен комментарием, не удалён.
/*
import { StyleSheet, Text, View } from 'react-native';

import { Spacing, WizardColors } from '@/constants/theme';
import type { ChecklistItem } from '@/lib/wizard-steps';

interface CaptureChecklistProps {
  items: ChecklistItem[];
  compact?: boolean;
}

export function CaptureChecklist({ items, compact = false }: CaptureChecklistProps) {
  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      {items.map((item) => (
        <View key={item.id} style={styles.row}>
          <View style={[styles.checkbox, item.done && styles.checkboxDone]}>
            {item.done ? <Text style={styles.checkmark}>✓</Text> : null}
          </View>
          <View style={styles.textBlock}>
            <Text style={[styles.label, item.done && styles.labelDone]}>{item.label}</Text>
            {item.hint && !compact ? (
              <Text style={[styles.hint, item.done && styles.hintDone]}>{item.hint}</Text>
            ) : null}
          </View>
          {item.hint && compact ? (
            <Text style={[styles.hintInline, item.done && styles.hintDone]}>{item.hint}</Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  containerCompact: {
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxDone: {
    backgroundColor: WizardColors.success,
    borderColor: WizardColors.success,
  },
  checkmark: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
  },
  textBlock: {
    flex: 1,
    gap: 2,
  },
  label: {
    color: WizardColors.textOnDark,
    fontSize: 15,
    fontWeight: '600',
  },
  labelDone: {
    color: WizardColors.textMutedOnDark,
  },
  hint: {
    color: WizardColors.textMutedOnDark,
    fontSize: 13,
  },
  hintInline: {
    color: WizardColors.textMutedOnDark,
    fontSize: 13,
    fontWeight: '500',
  },
  hintDone: {
    color: WizardColors.success,
  },
});

*/
