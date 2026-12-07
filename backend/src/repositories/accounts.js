export function accountRepository(db) {
  return {
    async create(name, email, passwordHash, role = 'patient') {
      const { rows } = await db.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
        [name, email, passwordHash, role],
      );
      return rows[0];
    },
    async findByEmail(email) {
      const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
      return rows[0];
    },
    async createSession(hash, userId, expires) {
      await db.query('INSERT INTO sessions VALUES ($1, $2, $3)', [hash, userId, expires]);
    },
    async findSession(hash) {
      const { rows } = await db.query(
        `SELECT users.id, users.name, users.email, users.role FROM sessions
         JOIN users ON users.id = sessions.user_id
         WHERE token_hash = $1 AND expires_at > now()`, [hash],
      );
      return rows[0];
    },
    async deleteSession(hash) {
      await db.query('DELETE FROM sessions WHERE token_hash = $1', [hash]);
    },
    async deleteExpiredSessions() {
      await db.query('DELETE FROM sessions WHERE expires_at <= now()');
    },
  };
}
