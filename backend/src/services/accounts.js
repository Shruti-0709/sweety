import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import { AppError } from '../errors.js';

export const sessionAge = 7 * 24 * 60 * 60 * 1000;
const digest = (token) => createHash('sha256').update(token).digest('hex');
const emailFrom = (email) => typeof email === 'string' ? email.trim().toLowerCase() : '';
const validPassword = (password) => typeof password === 'string' && Buffer.byteLength(password) <= 72 && !password.includes('\0');
const dummyHash = await bcrypt.hash(randomBytes(24).toString('hex'), 12);

export function accountService(repository) {
  return {
    async register(body = {}, role = 'patient') {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const email = emailFrom(body.email);
      if (!name || name.length > 100 || name.includes('\0')) {
        throw new AppError(400, 'Enter a name between 1 and 100 characters.');
      }
      if (email.length > 254 || !/^[^\s@\x00]+@[^\s@\x00]+\.[^\s@\x00]+$/.test(email)) {
        throw new AppError(400, 'Enter a valid email address.');
      }
      if (!validPassword(body.password) || body.password.length < 8) {
        throw new AppError(400, 'Choose a password with at least 8 characters and at most 72 UTF-8 bytes.');
      }
      const passwordHash = await bcrypt.hash(body.password, 12);
      try {
        return await repository.create(name, email, passwordHash, role);
      } catch (error) {
        if (error.code === '23505') throw new AppError(409, 'An account already exists for this email.');
        throw error;
      }
    },
    async login(body = {}, previousToken) {
      const email = emailFrom(body.email);
      const user = email && email.length <= 254 && !email.includes('\0')
        ? await repository.findByEmail(email) : undefined;
      const password = validPassword(body.password) ? body.password : '';
      const matches = await bcrypt.compare(password, user?.password_hash ?? dummyHash);
      if (!user || !matches) throw new AppError(401, 'Email or password is incorrect.');

      const token = randomBytes(32).toString('hex');
      await repository.deleteExpiredSessions();
      await repository.createSession(digest(token), user.id, new Date(Date.now() + sessionAge));
      if (previousToken) await repository.deleteSession(digest(previousToken));
      const { id, name, role } = user;
      return { token, user: { id, name, email, role } };
    },
    async authenticate(token) {
      const user = token && await repository.findSession(digest(token));
      if (!user) throw new AppError(401, 'Please log in to continue.');
      return user;
    },
    async logout(token) {
      if (token) await repository.deleteSession(digest(token));
    },
  };
}
