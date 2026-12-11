import { Router } from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  createDoctor,
  listDoctors,
  getDoctor,
  updateDoctor,
  deleteDoctor,
  getAvailableSlots,
  getDoctorDashboard,
} from '../controllers/doctor.controller.js';

const r = Router();
r.get('/', listDoctors);
r.get('/me/dashboard', protect, authorize('doctor'), getDoctorDashboard);
r.get('/:id/slots', getAvailableSlots);
r.get('/:id', getDoctor);
r.post('/', protect, authorize('admin'), createDoctor);
r.put('/:id', protect, authorize('admin', 'doctor'), updateDoctor);
r.delete('/:id', protect, authorize('admin'), deleteDoctor);

export default r;
