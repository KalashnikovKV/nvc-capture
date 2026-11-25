import { CaptureStatusKind } from '@/data';
import { t } from '@/res';

import { Button, ButtonSize, ButtonVariant } from '../Button';
import type { CardActionProps } from './CaptureCard.types';

/** The one next step a card offers for its status; none while the service is working. */
export function CardAction({
  status,
  title,
  onBuild,
  onCancelSending,
  onUseOnComputer,
  onScanAgain,
}: CardActionProps) {
  switch (status.kind) {
    case CaptureStatusKind.NotSent:
    case CaptureStatusKind.Gone:
      return (
        <Button
          label={t('maps.build')}
          accessibilityLabel={t('maps.buildAccessibility', { title })}
          size={ButtonSize.Compact}
          onPress={onBuild}
        />
      );
    case CaptureStatusKind.SendFailed:
      return <Button label={t('maps.retry')} size={ButtonSize.Compact} onPress={onBuild} />;
    case CaptureStatusKind.Sending:
      return (
        <Button
          label={t('maps.cancelSending')}
          variant={ButtonVariant.Secondary}
          size={ButtonSize.Compact}
          onPress={onCancelSending}
        />
      );
    case CaptureStatusKind.Success:
      return (
        <Button
          label={t('maps.useOnComputer')}
          size={ButtonSize.Compact}
          onPress={onUseOnComputer}
        />
      );
    case CaptureStatusKind.Fail:
      return (
        <Button
          label={t('maps.scanAgain')}
          variant={ButtonVariant.Secondary}
          size={ButtonSize.Compact}
          onPress={onScanAgain}
        />
      );
    default:
      return null;
  }
}
