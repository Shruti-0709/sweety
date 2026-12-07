import { rangesFor, validDate } from '../dates.js';
import { AppError } from '../errors.js';

const slots = ['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner'];

function checkDate(date, today) {
  if (!validDate(date) || date < '0001-02-01') throw new AppError(400, 'Enter a valid date.');
  if (date > today) throw new AppError(400, 'Date cannot be in the future.');
  return date;
}

function checkReading({ date, slot, value } = {}, today) {
  if (value == null || value === '') throw new AppError(400, 'Please enter a glucose value.');
  if (!Number.isInteger(value) || value < 40 || value > 600) {
    throw new AppError(400, 'Value must be between 40 and 600 mg/dl and must be a whole number.');
  }
  if (!Number.isInteger(slot) || slot < 1 || slot > slots.length) {
    throw new AppError(400, 'Choose one of the four time slots.');
  }
  return { date: checkDate(date, today), slot, value };
}

function readingId(id) {
  if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) {
    throw new AppError(400, 'Invalid reading ID.');
  }
  return Number(id);
}

function missingReading() {
  return new AppError(404, 'Reading not found.');
}

function summary(range, readings) {
  const count = readings.length;
  if (!count) return { ...range, count, highest: null, lowest: null, average: null };
  const values = readings.map(({ value }) => value);
  return {
    ...range,
    count,
    highest: Math.max(...values),
    lowest: Math.min(...values),
    average: Math.round(values.reduce((total, value) => total + value, 0) * 10 / count) / 10,
  };
}

export function readingService(repository, today) {
  async function save(operation, body, userId, creating = false) {
    const reading = checkReading(body, today());
    try {
      const saved = await operation(reading);
      if (!saved) throw missingReading();
      return saved;
    } catch (error) {
      if (error.code === '23505' && error.constraint === 'readings_day_slot') {
        const article = reading.slot === 1 ? 'a' : 'an';
        const duplicate = `You already have ${article} ${slots[reading.slot - 1]} reading for this date.`;
        const full = creating && (await repository.list(userId, reading.date, reading.date)).length === slots.length;
        throw new AppError(409, full ? `${duplicate} You can add only 4 readings per day.` : duplicate);
      }
      throw error;
    }
  }

  return {
    list(userId, date = today()) {
      const day = checkDate(date, today());
      return repository.list(userId, day, day);
    },
    create(userId, body) {
      return save((reading) => repository.create(userId, reading), body, userId, true);
    },
    update(userId, id, body) {
      const key = readingId(id);
      return save((reading) => repository.update(userId, key, reading), body, userId);
    },
    async remove(userId, id) {
      if (!await repository.remove(userId, readingId(id))) throw missingReading();
    },
    async reports(userId, date = today()) {
      const ranges = rangesFor(checkDate(date, today()));
      const readings = await repository.list(userId, ranges.monthly.start, date);
      const daily = readings.filter((reading) => reading.date === date);
      return {
        daily: { ...summary(ranges.daily, daily), readings: daily },
        monthToDate: summary(ranges.monthToDate, readings.filter((reading) => reading.date >= ranges.monthToDate.start)),
        monthly: summary(ranges.monthly, readings.filter((reading) => reading.date <= ranges.monthly.end)),
      };
    },
  };
}
