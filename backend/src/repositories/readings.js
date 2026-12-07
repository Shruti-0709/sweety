const fields = "id, to_char(reading_date, 'YYYY-MM-DD') AS date, slot, value";

export function readingRepository(db) {
  return {
    async list(userId, start, end) {
      const { rows } = await db.query(
        `SELECT ${fields} FROM readings
         WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
         ORDER BY reading_date, slot`, [userId, start, end],
      );
      return rows;
    },
    async create(userId, { date, slot, value }) {
      const { rows } = await db.query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4) RETURNING ${fields}`, [userId, date, slot, value],
      );
      return rows[0];
    },
    async update(userId, id, { date, slot, value }) {
      const { rows } = await db.query(
        `UPDATE readings SET reading_date = $3, slot = $4, value = $5
         WHERE user_id = $1 AND id = $2 RETURNING ${fields}`, [userId, id, date, slot, value],
      );
      return rows[0];
    },
    async remove(userId, id) {
      const { rowCount } = await db.query(
        'DELETE FROM readings WHERE user_id = $1 AND id = $2', [userId, id],
      );
      return rowCount > 0;
    },
  };
}
