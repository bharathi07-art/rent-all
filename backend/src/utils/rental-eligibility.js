const millisecondsPerDay = 24 * 60 * 60 * 1000;

export function rentalPeriodComplete(startDate, days, now = new Date()) {
  if (!(startDate instanceof Date) || !Number.isInteger(days) || days < 1) return false;
  return now.getTime() >= startDate.getTime() + days * millisecondsPerDay;
}
