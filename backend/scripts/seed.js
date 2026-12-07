import bcrypt from 'bcrypt';
import pg from 'pg';
import { todayIn, rangesFor } from '../src/dates.js';

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in the root .env file.');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const email = 'demo@example.com';
const password = 'SweetyDemo2026!';
const today = todayIn(process.env.APP_TIME_ZONE || 'UTC');
const { monthToDate, monthly } = rangesFor(today);
const samples = [
  [today, 1, 106], [today, 2, 142], [today, 3, 128],
  [monthToDate.start, 4, 133],
  [monthly.start, 1, 97], [monthly.start, 3, 145], [monthly.end, 4, 118],
];
const client = await pool.connect();
try {
  await client.query('BEGIN');
  const { rows } = await client.query(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    ['Demo Patient', email, await bcrypt.hash(password, 12)],
  );
  if (!rows.length) {
    console.log('Demo email already exists. Existing account and readings were preserved.');
  } else {
    for (const [date, slot, value] of samples) {
      await client.query(
        'INSERT INTO readings (user_id, reading_date, slot, value) VALUES ($1, $2, $3, $4)',
        [rows[0].id, date, slot, value],
      );
    }
    console.log(`Demo login: ${email} / ${password}`);
  }
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
  await pool.end();
}
