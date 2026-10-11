const RU_MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

export function formatDuration(seconds: number): string {
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(wholeSeconds / 60);
  const remainder = wholeSeconds % 60;
  return `${minutes}:${remainder.toString().padStart(2, '0')}`;
}

export function formatCaptureDateLabel(captureId: string, savedAt?: string): string {
  const match = captureId.match(/^capture_(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})$/);
  if (match) {
    const [, , month, day, hour, minute] = match;
    const monthName = RU_MONTHS[Number(month) - 1] ?? month;
    return `${Number(day)} ${monthName}, ${hour}:${minute}`;
  }

  if (savedAt) {
    const date = new Date(savedAt);
    if (!Number.isNaN(date.getTime())) {
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${date.getDate()} ${RU_MONTHS[date.getMonth()]}, ${hours}:${minutes}`;
    }
  }

  return captureId;
}
