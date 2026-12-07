import { AppError } from '../errors.js';

export function doctorService(repository, readings) {
  return {
    patients: (doctorId) => repository.patients(doctorId),
    async report(doctorId, patientId, date) {
      if (!/^[1-9]\d*$/.test(patientId) || Number(patientId) > 2147483647
          || !await repository.assigned(doctorId, patientId)) {
        throw new AppError(404, 'Assigned patient not found.');
      }
      return readings.reports(patientId, date);
    },
  };
}
