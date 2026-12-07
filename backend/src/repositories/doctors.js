export function doctorRepository(db) {
  return {
    async patients(doctorId) {
      const { rows } = await db.query(
        `SELECT users.id, users.name FROM doctor_patients
         JOIN users ON users.id = patient_id AND users.role = 'patient'
         WHERE doctor_id = $1 ORDER BY users.name, users.id`, [doctorId],
      );
      return rows;
    },
    async assigned(doctorId, patientId) {
      const { rowCount } = await db.query(
        `SELECT 1 FROM doctor_patients JOIN users ON users.id = patient_id AND users.role = 'patient'
         WHERE doctor_id = $1 AND patient_id = $2`, [doctorId, patientId],
      );
      return rowCount > 0;
    },
    async assign(doctorEmail, patientEmail) {
      const { rowCount } = await db.query(
        `INSERT INTO doctor_patients (doctor_id, patient_id)
         SELECT doctor.id, patient.id FROM users AS doctor CROSS JOIN users AS patient
         WHERE doctor.email = $1 AND doctor.role = 'doctor'
           AND patient.email = $2 AND patient.role = 'patient'
         ON CONFLICT (doctor_id, patient_id) DO UPDATE SET patient_id = EXCLUDED.patient_id`,
        [doctorEmail, patientEmail],
      );
      return rowCount > 0;
    },
    async unassign(doctorEmail, patientEmail) {
      const { rowCount } = await db.query(
        `DELETE FROM doctor_patients USING users AS doctor, users AS patient
         WHERE doctor_id = doctor.id AND patient_id = patient.id
           AND doctor.email = $1 AND patient.email = $2`, [doctorEmail, patientEmail],
      );
      return rowCount > 0;
    },
  };
}
