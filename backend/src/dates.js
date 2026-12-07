export function todayIn(timeZone, instant = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return [values.year, values.month, values.day].join('-');
}

export function validDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000')) {
    return false;
  }
  const parsed = new Date(date);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function rangesFor(date) {
  const monthStart = date.slice(0, 7) + '-01';
  const previousEnd = new Date(monthStart);
  previousEnd.setUTCDate(0);
  const monthEnd = previousEnd.toISOString().slice(0, 10);
  return {
    daily: { start: date, end: date },
    monthToDate: { start: monthStart, end: date },
    monthly: { start: monthEnd.slice(0, 7) + '-01', end: monthEnd },
  };
}
