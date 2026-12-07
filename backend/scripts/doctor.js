import pg from 'pg';
import { accountRepository } from '../src/repositories/accounts.js';
import { doctorRepository } from '../src/repositories/doctors.js';
import { accountService } from '../src/services/accounts.js';

const [command, doctorEmail, argument] = process.argv.slice(2);
if (!['create', 'assign', 'unassign'].includes(command) || !doctorEmail || !argument) {
  console.error('Usage: doctor create <doctor-email> <name> | doctor assign|unassign <doctor-email> <patient-email>');
  process.exit(1);
}
if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in the root .env file.');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

try {
  if (command === 'create') {
    await accountService(accountRepository(pool)).register({
      name: argument, email: doctorEmail, password: process.env.DOCTOR_PASSWORD,
    }, 'doctor');
    console.log('Doctor account created.');
  } else {
    const changed = await doctorRepository(pool)[command](
      doctorEmail.trim().toLowerCase(), argument.trim().toLowerCase(),
    );
    if (!changed) throw new Error('No matching doctor and patient assignment could be updated.');
    console.log(command === 'assign' ? 'Patient assigned.' : 'Assignment removed.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
