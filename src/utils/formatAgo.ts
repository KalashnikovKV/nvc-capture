import { t } from '@/res';

/** "just now", "40 s ago", "5 min ago", "3 h ago", "2 d ago". */
export function formatAgo(from: Date | string, now: Date = new Date()): string {
  const moment = typeof from === 'string' ? new Date(from) : from;
  const seconds = Math.max(0, Math.round((now.getTime() - moment.getTime()) / 1000));
  if (Number.isNaN(seconds) || seconds < 10) {
    return t('time.justNow');
  }
  if (seconds < 60) {
    return t('time.secondsAgo', { count: seconds });
  }
  if (seconds < 3600) {
    return t('time.minutesAgo', { count: Math.floor(seconds / 60) });
  }
  if (seconds < 86_400) {
    return t('time.hoursAgo', { count: Math.floor(seconds / 3600) });
  }
  return t('time.daysAgo', { count: Math.floor(seconds / 86_400) });
}
