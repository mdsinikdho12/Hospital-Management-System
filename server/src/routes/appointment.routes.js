import { Router } from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  bookAppointment,
  listAppointments,
  myAppointments,
  doctorAppointments,
  getAppointment,
  updateAppointmentStatus,
  cancelAppointment,
} from '../controllers/appointment.controller.js';

const r = Router();
r.use(protect);
r.post('/', authorize('patient'), bookAppointment);
r.get('/', authorize('admin'), listAppointments);
r.get('/my', authorize('patient'), myAppointments);
r.get('/doctor', authorize('doctor'), doctorAppointments);
r.get('/:id', getAppointment);
r.patch('/:id/status', authorize('doctor', 'admin'), updateAppointmentStatus);
r.patch('/:id/cancel', authorize('patient', 'admin'), cancelAppointment);

export default r;
