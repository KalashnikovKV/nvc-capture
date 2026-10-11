import { formatCaptureDateLabel, formatDuration } from '@/lib/capture-format';

describe('formatDuration', () => {
  it('formats whole minutes and seconds', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(9)).toBe('0:09');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3599)).toBe('59:59');
  });

  it('drops a fractional second and clamps negatives', () => {
    expect(formatDuration(22.9)).toBe('0:22');
    expect(formatDuration(-3)).toBe('0:00');
  });
});

describe('formatCaptureDateLabel', () => {
  const months = [
    ['01', 'января'],
    ['02', 'февраля'],
    ['03', 'марта'],
    ['04', 'апреля'],
    ['05', 'мая'],
    ['06', 'июня'],
    ['07', 'июля'],
    ['08', 'августа'],
    ['09', 'сентября'],
    ['10', 'октября'],
    ['11', 'ноября'],
    ['12', 'декабря'],
  ] as const;

  it.each(months)('writes %s as %s without a leading zero on the day', (month, name) => {
    expect(formatCaptureDateLabel(`capture_2026-${month}-06_145900`)).toBe(`6 ${name}, 14:59`);
  });

  it('keeps the hour and minute from the capture id', () => {
    expect(formatCaptureDateLabel('capture_2026-01-02_000500')).toBe('2 января, 00:05');
  });

  it('falls back to savedAt when the id is not a capture timestamp', () => {
    const savedAt = new Date(2026, 0, 2, 9, 5).toISOString();
    expect(formatCaptureDateLabel('manual-id', savedAt)).toBe('2 января, 09:05');
  });

  it('returns the id when neither the capture id nor savedAt is a date', () => {
    expect(formatCaptureDateLabel('manual-id', 'not-a-date')).toBe('manual-id');
    expect(formatCaptureDateLabel('manual-id')).toBe('manual-id');
  });
});
