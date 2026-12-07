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
    async paginate(userId, date, limit, offset) {
      // One statement gives the page and count the same snapshot, even for an empty page.
      const { rows: [result] } = await db.query(
        `WITH matching AS NOT MATERIALIZED (
           SELECT * FROM readings WHERE user_id = $1 AND ($2::date IS NULL OR reading_date = $2)
         ), page AS (
           SELECT ${fields} FROM matching
           ORDER BY reading_date DESC, slot LIMIT $3 OFFSET $4
         )
         SELECT (SELECT count(*)::integer FROM matching) AS total,
                COALESCE(json_agg(page ORDER BY page.date DESC, page.slot), '[]') AS readings
         FROM page`, [userId, date, limit, offset],
      );
      return result;
    },
    async reportVersion(userId) {
      const { rows } = await db.query('SELECT report_version FROM users WHERE id = $1', [userId]);
      return rows[0]?.report_version;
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
