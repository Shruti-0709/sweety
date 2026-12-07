import bcrypt from 'bcrypt';
import pg from 'pg';
import { doctorRepository } from '../src/repositories/doctors.js';
import { todayIn, rangesFor } from '../src/dates.js';

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in the root .env file.');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const email = 'demo@example.com';
const password = 'SweetyDemo2026!';
const doctorEmail = 'doctor@example.com';
const doctorPassword = 'SweetyDoctor2026!';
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
    console.log(`Demo patient login: ${email} / ${password}`);
  }
  const doctor = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'doctor')
     ON CONFLICT (email) DO NOTHING`,
    ['Demo Doctor', doctorEmail, await bcrypt.hash(doctorPassword, 12)],
  );
  // Avoid assigning a pre-existing patient account to a demo doctor with a public password.
  if (rows.length) await doctorRepository(client).assign(doctorEmail, email);
  if (doctor.rowCount) console.log(`Demo doctor login: ${doctorEmail} / ${doctorPassword}`);
  if (!rows.length) console.log('To link existing demo accounts, use the doctor assignment command.');
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
  await pool.end();
}
