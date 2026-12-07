import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';
import pg from 'pg';
import { todayIn, validDate } from './dates.js';
import { reminderRepository } from './repositories/reminders.js';

const { DATABASE_URL, REDIS_URL, APP_TIME_ZONE = 'UTC' } = process.env;
const [mode, date = todayIn(APP_TIME_ZONE)] = process.argv.slice(2);
if (!REDIS_URL) throw new Error('Set REDIS_URL in the root .env file.');
if (mode && mode !== '--enqueue') throw new Error('Usage: reminders [--enqueue [YYYY-MM-DD]]');
if (!validDate(date) || date > todayIn(APP_TIME_ZONE)) throw new Error('Enter a valid date up to today.');
if (!mode && !DATABASE_URL) throw new Error('Set DATABASE_URL in the root .env file.');

const connection = new Redis(REDIS_URL, {
  maxRetriesPerRequest: mode ? 1 : null,
  ...(mode && { retryStrategy: () => null }),
});
connection.on('error', (error) => console.error('Reminders Redis connection error', error.code ?? error.name));

const name = 'sweety-reminders';
const queue = new Queue(name, { connection, defaultJobOptions: {
  attempts: 3,
  backoff: { type: 'fixed', delay: 5000 },
  removeOnComplete: { count: 30 },
  removeOnFail: { count: 30 },
} });
queue.on('error', (error) => console.error('Reminder queue error', error.code ?? error.name));

if (mode === '--enqueue') {
  try {
    const job = await queue.add('daily-reminder', { date });
    console.log(`Queued reminder job ${job.id} for ${date}.`);
  } finally {
    await queue.close();
    connection.disconnect();
  }
} else {
  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  pool.on('error', (error) => console.error('Reminder database error', error.code ?? error.name));
  const reminders = reminderRepository(pool);
  const worker = new Worker(name, async (job) => {
    // BullMQ puts the scheduled time in the scheduler job ID.
    const scheduled = job.id?.startsWith('repeat:') && Number(job.id.split(':').at(-1));
    const day = job.data.date ?? todayIn(APP_TIME_ZONE, new Date(scheduled || job.timestamp));
    const count = await reminders.logMissing(day);
    console.log(`Reminder log for ${day}: ${count} new entries.`);
    return count;
  }, { connection, autorun: false });
  worker.on('error', (error) => console.error('Reminder worker error', error.code ?? error.name));
  worker.on('failed', (job, error) => console.error(`Reminder job ${job?.id} failed`, error.code ?? error.name));

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, async () => {
      // Disconnect Redis early if startup is still waiting for it.
      if (!worker.isRunning()) connection.disconnect();
      await worker.close();
      await queue.close();
      connection.disconnect();
      await pool.end();
    });
  }

  try {
    await queue.upsertJobScheduler(
      'daily-reminder', { pattern: '0 21 * * *', tz: APP_TIME_ZONE }, { name: 'daily-reminder' },
    );
    console.log(`Reminder worker scheduled for 21:00 (${APP_TIME_ZONE}).`);
    await worker.run();
  } catch (error) {
    if (connection.status !== 'end') {
      console.error('Could not start reminder worker', error.code ?? error.name);
      process.exitCode = 1;
    }
  } finally {
    await worker.close();
    await queue.close();
    connection.disconnect();
    await pool.end().catch(() => {});
  }
}
