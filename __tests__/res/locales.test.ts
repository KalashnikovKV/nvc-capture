import { t } from '@/res';
import { formatAgo } from '@/utils';

describe('English copy', () => {
  it('uses the English labels for scan, maps and results', () => {
    expect(t('scan.title')).toBe('Scan');
    expect(t('tabs.scan')).toBe('Scan');
    expect(t('tabs.maps')).toBe('My maps');
    expect(t('tabs.settings')).toBe('Settings');
    expect(t('maps.emptyTitle')).toBe('No maps yet');
    expect(t('maps.build')).toBe('Build map');
    expect(t('maps.status.success')).toBe('Ready');
    expect(t('maps.status.sending', { percent: 45 })).toBe('Sending 45%');
    expect(t('maps.useOnComputer')).toBe('Use on a computer');
    expect(t('result.successTitle')).toBe('Capture looks good');
    expect(t('result.warnTitle')).toBe('Recapture needed');
    expect(t('result.build')).toBe('Build map');
    expect(t('result.reshoot')).toBe('Scan again');
    expect(t('wizard.hints.orbitZone')).toBe(
      'Walk slowly around the spot, 30–40 cm away, until dots cover every side.',
    );
    expect(t('wizard.tracking.ready')).toBe('AR ready');
    expect(t('wizard.tracking.unavailable')).toBe('AR unavailable');
  });

  it('fills in numbers and leaves unknown keys visible', () => {
    expect(t('maps.meta', { duration: 22, depth: 'LiDAR', floor: 'floor found' })).toBe(
      '22 s · LiDAR · floor found',
    );
    expect(t('result.durationValue', { count: 22 })).toBe('22 s');
    expect(t('result.lidarValue', { count: 186 })).toBe('LiDAR · 186 frames');
    expect(t('result.noLidarValue')).toBe('none');
    expect(t('nope.missing' as never)).toBe('nope.missing');
  });

  it('uses the product wording for the reshoot reasons', () => {
    expect(t('preflight.duration_too_short')).toBe('Record for 10 to 30 seconds.');
    expect(t('preflight.video_missing')).toBe('The video file is missing.');
    expect(t('preflight.orbit_too_small')).toBe('Walk all the way around the spot.');
    expect(t('preflight.zone_too_large')).toBe(
      'The walk left the spot. Walk around one spot of about 80×80 cm.',
    );
  });

  it('says how long ago something happened', () => {
    const now = new Date('2026-11-15T12:00:00Z');
    expect(formatAgo('2026-11-15T11:59:55Z', now)).toBe('just now');
    expect(formatAgo('2026-11-15T11:59:20Z', now)).toBe('40 s ago');
    expect(formatAgo('2026-11-15T11:55:00Z', now)).toBe('5 min ago');
    expect(formatAgo('2026-11-15T09:00:00Z', now)).toBe('3 h ago');
    expect(formatAgo(new Date('2026-11-13T12:00:00Z'), now)).toBe('2 d ago');
    expect(formatAgo('not a date', now)).toBe('just now');
  });
});
