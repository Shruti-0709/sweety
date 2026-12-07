import pg from 'pg';
import { createApp } from './app.js';
import { todayIn } from './dates.js';

const { DATABASE_URL, PORT = 3000, APP_TIME_ZONE = 'UTC' } = process.env;
if (!DATABASE_URL) throw new Error('Set DATABASE_URL in the root .env file.');
todayIn(APP_TIME_ZONE);

const pool = new pg.Pool({ connectionString: DATABASE_URL });
pool.on('error', (error) => console.error('Idle database connection error', error.code ?? error.name));
try {
  await pool.query('SELECT 1 FROM readings LIMIT 1');
} catch (error) {
  await pool.end();
  throw new Error('Could not connect to the readings database. Check DATABASE_URL and run db:setup.', { cause: error });
}

const server = createApp(pool).listen(Number(PORT), () => {
  console.log(`Sweety is listening on http://localhost:${server.address().port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => pool.end()));
}
