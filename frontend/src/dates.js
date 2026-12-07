const longDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
export const formatDate = (date) => longDate.format(new Date(date));
export const formatRange = (start, end) => longDate.formatRange(new Date(start), new Date(end));

export function previousDay(date) {
  const day = new Date(date);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

export const minimumDate = '0001-02-01';
