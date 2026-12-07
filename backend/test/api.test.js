import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import bcrypt from 'bcrypt';
import pg from 'pg';
import Redis from 'ioredis';
import { createReportCache } from '../src/repositories/reportCache.js';
import { reminderRepository } from '../src/repositories/reminders.js';
import { createApp } from '../src/app.js';

const connectionString = process.env.TEST_DATABASE_URL;
const redisUrl = process.env.TEST_REDIS_URL;
const date = '2026-10-15';

test('authentication, reading management and reports with PostgreSQL', {
  skip: !connectionString && 'Set TEST_DATABASE_URL to run the PostgreSQL integration tests.',
}, async (context) => {
  const schema = `test_${randomBytes(8).toString('hex')}`;
  const admin = new pg.Pool({ connectionString });
  context.after(() => admin.end());
  await admin.query(`CREATE SCHEMA ${schema}`);
  const db = new pg.Pool({ connectionString, options: `-c search_path=${schema}` });
  context.after(async () => {
    await db.end();
    const cleanup = new pg.Pool({ connectionString });
    try {
      await cleanup.query(`DROP SCHEMA ${schema} CASCADE`);
    } finally {
      await cleanup.end();
    }
  });
  await db.query(await readFile(new URL('../schema.sql', import.meta.url), 'utf8'));

  const cache = redisUrl ? createReportCache(redisUrl, 60) : undefined;
  context.after(() => cache?.close());
  const server = createApp(db, { today: () => '2026-10-20', cache }).listen(0, '127.0.0.1');
  context.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api`;

  async function request(path, { method = 'GET', body, cookie } = {}) {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(cookie && { Cookie: cookie }),
        ...(body && { 'Content-Type': 'application/json' }),
      },
      body: body && JSON.stringify(body),
    });
    return {
      status: response.status,
      cookie: response.headers.get('set-cookie'),
      data: response.status === 204 ? null : await response.json(),
    };
  }

  const patient = { name: 'First Patient', email: 'PATIENT@example.com', password: 'glucose-example-123' };
  const second = { ...patient, name: 'Second Patient', email: 'second@example.com' };
  let cookie;
  let reading;

  await context.test('registers, hashes passwords, logs in, and rejects invalid credentials', async () => {
    assert.equal((await request('/reports')).status, 401);
    assert.equal((await request('/auth/register', { method: 'POST', body: patient })).status, 201);
    assert.equal((await request('/auth/register', { method: 'POST', body: patient })).status, 409);
    const { rows: [saved] } = await db.query('SELECT password_hash, email FROM users');
    assert.equal(saved.email, 'patient@example.com');
    assert.notEqual(saved.password_hash, patient.password);
    assert.equal(await bcrypt.compare(patient.password, saved.password_hash), true);
    assert.equal((await request('/auth/login', { method: 'POST', body: { ...patient, password: 'wrong' } })).status, 401);
    const login = await request('/auth/login', { method: 'POST', body: patient });
    assert.equal(login.status, 200);
    assert.match(login.cookie, /HttpOnly/);
    assert.match(login.cookie, /SameSite=Strict/);
    cookie = login.cookie.split(';')[0];
    assert.equal((await request('/auth/session', { cookie })).data.user.name, patient.name);
  });

  function add(patch = {}) {
    return request('/readings', { method: 'POST', cookie, body: { date, slot: 1, value: 100, ...patch } });
  }

  await context.test('validates readings and serializes competing inserts with the unique constraint', async () => {
    for (const [patch, message] of [
      [{ value: null }, /enter a glucose value/],
      [{ value: 39 }, /between 40 and 600/],
      [{ value: 601 }, /between 40 and 600/],
      [{ value: 100.1 }, /whole number/],
      [{ value: '100' }, /whole number/],
      [{ date: '2026-10-21' }, /future/],
      [{ date: '2026-09-31' }, /valid date/],
      [{ slot: 5 }, /time slots/],
    ]) {
      const result = await add(patch);
      assert.equal(result.status, 400);
      assert.match(result.data.error, message);
    }

    const results = await Promise.all([add(), add()]);
    assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409]);
    assert.match(results.find(({ status }) => status === 409).data.error, /Morning \(fasting\)/);
    reading = results.find(({ status }) => status === 201).data;
    for (const [slot, value] of [[2, 101], [3, 40], [4, 600]]) {
      assert.equal((await add({ slot, value })).status, 201);
    }
    const full = await add({ slot: 3 });
    assert.equal(full.status, 409);
    assert.match(full.data.error, /only 4 readings per day/);
    assert.equal((await request(`/readings?date=${date}`, { cookie })).data.length, 4);
  });

  await context.test('summarizes inclusive date ranges and returns empty reports', async () => {
    for (const [day, value] of [['2026-09-01', 80], ['2026-09-30', 105], ['2026-10-01', 120], ['2026-10-16', 500], ['2026-08-31', 400]]) {
      assert.equal((await add({ date: day, value })).status, 201);
    }
    const { data: reports } = await request(`/reports?date=${date}`, { cookie });
    const { readings, ...daily } = reports.daily;
    assert.deepEqual(readings.map(({ slot }) => slot), [1, 2, 3, 4]);
    assert.deepEqual(daily, { start: date, end: date, count: 4, highest: 600, lowest: 40, average: 210.3 });
    assert.deepEqual(reports.monthToDate, { start: '2026-10-01', end: date, count: 5, highest: 600, lowest: 40, average: 192.2 });
    assert.deepEqual(reports.monthly, { start: '2026-09-01', end: '2026-09-30', count: 2, highest: 105, lowest: 80, average: 92.5 });
    const empty = await request('/reports?date=2026-09-10', { cookie });
    assert.deepEqual(empty.data.daily, { start: '2026-09-10', end: '2026-09-10', count: 0, highest: null, lowest: null, average: null, readings: [] });
  });

  await context.test('paginates only owned readings with stable sorting and validated parameters', async () => {
    const first = await request('/readings?page=1&limit=2', { cookie });
    assert.deepEqual([first.data.total, first.data.totalPages, first.data.page, first.data.limit], [9, 5, 1, 2]);
    assert.deepEqual(first.data.readings.map(({ date, slot }) => [date, slot]), [
      ['2026-10-16', 1], ['2026-10-15', 1],
    ]);
    const second = await request('/readings?date=2026-10-15&page=2&limit=2', { cookie });
    assert.equal(second.data.total, 4);
    assert.deepEqual(second.data.readings.map(({ slot }) => slot), [3, 4]);
    assert.deepEqual((await request('/readings?page=50', { cookie })).data.readings, []);
    for (const query of ['page=0', 'page=1.5', 'page=1&page=2', 'limit=101', 'date=bad&limit=3']) {
      assert.equal((await request(`/readings?${query}`, { cookie })).status, 400);
    }
  });

  await context.test('requires assignment for doctor access and keeps it read-only', async () => {
    const patientResponse = await request('/auth/session', { cookie });
    const patientId = patientResponse.data.user.id;
    const password = 'glucose-doctor-123';
    const hash = await bcrypt.hash(password, 4);
    const { rows: [{ id: doctorId }] } = await db.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ('Test Doctor', 'doctor@example.com', $1, 'doctor') RETURNING id`, [hash],
    );
    const result = await request('/auth/register', {
      method: 'POST', body: { ...patient, email: 'role-check@example.com', role: 'doctor' },
    });
    assert.equal(result.data.user.role, 'patient');
    const login = await request('/auth/login', { method: 'POST', body: { email: 'doctor@example.com', password } });
    assert.equal(login.data.user.role, 'doctor');
    const doctorCookie = login.cookie.split(';')[0];
    const path = `/doctor/patients/${patientId}/reports?date=${date}`;
    assert.equal((await request(path, { cookie })).status, 403);
    assert.equal((await request(path, { cookie: doctorCookie })).status, 404);
    assert.deepEqual((await request('/doctor/patients', { cookie: doctorCookie })).data, []);
    await db.query('INSERT INTO doctor_patients VALUES ($1, $2)', [doctorId, patientId]);
    assert.deepEqual((await request('/doctor/patients', { cookie: doctorCookie })).data, [{ id: patientId, name: patient.name }]);
    assert.equal((await request(path, { cookie: doctorCookie })).data.daily.count, 4);
    assert.equal((await request('/readings?page=1', { cookie: doctorCookie })).status, 403);
    assert.equal((await request('/readings', {
      method: 'POST', cookie: doctorCookie, body: { date, slot: 1, value: 100 },
    })).status, 403);
    await db.query('DELETE FROM doctor_patients WHERE doctor_id = $1', [doctorId]);
    assert.equal((await request(path, { cookie: doctorCookie })).status, 404);
  });

  await context.test('logs a single reminder for patients with fewer than four readings', async () => {
    const repository = reminderRepository(db);
    assert.equal(await repository.logMissing(date), 1);
    assert.equal(await repository.logMissing(date), 0);
    const { rows } = await db.query(
      'SELECT email, reading_count FROM reminder_log JOIN users ON users.id = patient_id',
    );
    assert.deepEqual(rows, [{ email: 'role-check@example.com', reading_count: 0 }]);
  });

  await context.test('reads and invalidates cached reports after creating, moving and deleting', {
    skip: !redisUrl && 'Set TEST_REDIS_URL to run the cache integration test.',
  }, async () => {
    const redis = new Redis(redisUrl);
    try {
      const selected = '2026-09-29';
      const path = `/reports?date=${selected}`;
      const warm = await request(path, { cookie });
      assert.equal(warm.data.daily.count, 0);
      const { rows: [owner] } = await db.query('SELECT report_version FROM users WHERE email = $1', ['patient@example.com']);
      const key = `sweety:reports:v1:${owner.report_version}:${selected}`;
      assert.deepEqual(JSON.parse(await redis.get(key)), warm.data);
      const added = await add({ date: selected, value: 126 });
      assert.equal((await request(path, { cookie })).data.daily.average, 126);
      const readingPath = `/readings/${added.data.id}`;
      assert.equal((await request(readingPath, {
        method: 'PUT', cookie, body: { date: '2026-09-28', slot: 2, value: 140 },
      })).status, 200);
      const moved = await request(path, { cookie });
      assert.equal(moved.data.daily.count, 0);
      assert.equal(moved.data.monthReadings.some(({ value }) => value === 140), true);
      assert.equal((await request(readingPath, { method: 'DELETE', cookie })).status, 204);
      assert.equal((await request(path, { cookie })).data.monthReadings.some(({ value }) => value === 140), false);
    } finally {
      redis.disconnect();
    }
  });

  await context.test('isolates records and updates, moves, and deletes an owned reading', async () => {
    assert.equal((await request('/auth/register', { method: 'POST', body: second })).status, 201);
    const login = await request('/auth/login', { method: 'POST', body: second });
    const otherCookie = login.cookie.split(';')[0];
    const path = `/readings/${reading.id}`;
    const update = { date, slot: 1, value: 115 };
    assert.equal((await request(`/reports?date=${date}`, { cookie: otherCookie })).data.daily.count, 0);
    assert.deepEqual((await request(`/readings?date=${date}`, { cookie: otherCookie })).data, []);
    assert.equal((await request('/readings?page=1', { cookie: otherCookie })).data.total, 0);
    assert.equal((await request(path, { method: 'PUT', cookie: otherCookie, body: update })).status, 404);
    assert.equal((await request(path, { method: 'DELETE', cookie: otherCookie })).status, 404);
    assert.equal((await request(path, { method: 'PUT', cookie, body: { ...update, slot: 2 } })).status, 409);
    assert.equal((await request(path, { method: 'PUT', cookie, body: update })).data.value, 115);
    assert.equal((await request(path, { method: 'PUT', cookie, body: { ...update, date: '2026-10-14' } })).status, 200);
    assert.equal((await request(path, { method: 'DELETE', cookie })).status, 204);
    assert.equal((await request(path, { method: 'DELETE', cookie })).status, 404);
    assert.equal((await request('/auth/logout', { method: 'POST', body: {}, cookie })).status, 204);
    assert.equal((await request('/auth/session', { cookie })).status, 401);
  });
});
