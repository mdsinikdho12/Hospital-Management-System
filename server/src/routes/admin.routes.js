import { Router } from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  getDashboardData,
  getAppointmentsReport,
  getDoctorsReport,
  getPatientsReport,
  exportReport,
} from '../controllers/admin.controller.js';

const r = Router();
r.use(protect, authorize('admin'));
r.get('/dashboard', getDashboardData);
r.get('/reports/appointments', getAppointmentsReport);
r.get('/reports/doctors', getDoctorsReport);
r.get('/reports/patients', getPatientsReport);
r.get('/reports/export', exportReport);

export default r;
