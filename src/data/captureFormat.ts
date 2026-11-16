const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatCaptureDateLabel(captureId: string, savedAt?: string): string {
  const match = captureId.match(/^capture_(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})$/);
  if (match) {
    const [, , month, day, hour, minute] = match;
    const monthName = MONTHS[Number(month) - 1] ?? month;
    return `${Number(day)} ${monthName}, ${hour}:${minute}`;
  }

  if (savedAt) {
    const date = new Date(savedAt);
    if (!Number.isNaN(date.getTime())) {
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${date.getDate()} ${MONTHS[date.getMonth()]}, ${hours}:${minutes}`;
    }
  }

  return captureId;
}
