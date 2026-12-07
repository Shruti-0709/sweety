export function reminderRepository(db) {
  return {
    async logMissing(date) {
      const { rowCount } = await db.query(
        `INSERT INTO reminder_log (patient_id, reminder_date, reading_count)
         SELECT users.id, $1::date, count(readings.id)::smallint
         FROM users
         LEFT JOIN readings ON readings.user_id = users.id AND readings.reading_date = $1::date
         WHERE users.role = 'patient'
         GROUP BY users.id HAVING count(readings.id) < 4
         ON CONFLICT (patient_id, reminder_date) DO NOTHING`, [date],
      );
      return rowCount;
    },
  };
}
