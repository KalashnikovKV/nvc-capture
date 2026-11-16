import { formatCaptureDateLabel } from '@/data/captureFormat';

describe('formatCaptureDateLabel', () => {
  const months = [
    ['01', 'Jan'],
    ['02', 'Feb'],
    ['03', 'Mar'],
    ['04', 'Apr'],
    ['05', 'May'],
    ['06', 'Jun'],
    ['07', 'Jul'],
    ['08', 'Aug'],
    ['09', 'Sep'],
    ['10', 'Oct'],
    ['11', 'Nov'],
    ['12', 'Dec'],
  ] as const;

  it.each(months)('writes %s as %s without a leading zero on the day', (month, name) => {
    expect(formatCaptureDateLabel(`capture_2026-${month}-06_145900`)).toBe(`6 ${name}, 14:59`);
  });

  it('keeps the hour and minute from the capture id', () => {
    expect(formatCaptureDateLabel('capture_2026-01-02_000500')).toBe('2 Jan, 00:05');
  });

  it('falls back to savedAt when the id is not a capture timestamp', () => {
    const savedAt = new Date(2026, 0, 2, 9, 5).toISOString();
    expect(formatCaptureDateLabel('manual-id', savedAt)).toBe('2 Jan, 09:05');
  });

  it('returns the id when neither the capture id nor savedAt is a date', () => {
    expect(formatCaptureDateLabel('manual-id', 'not-a-date')).toBe('manual-id');
    expect(formatCaptureDateLabel('manual-id')).toBe('manual-id');
  });
});
