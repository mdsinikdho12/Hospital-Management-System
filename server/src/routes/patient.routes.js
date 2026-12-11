import { Router } from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  createPatient,
  listPatients,
  searchPatients,
  getPatient,
  updatePatient,
  deletePatient,
  getPatientDashboard,
} from '../controllers/patient.controller.js';

const r = Router();
r.use(protect);
r.get('/search', authorize('admin', 'doctor'), searchPatients);
r.get('/me/dashboard', authorize('patient'), getPatientDashboard);
r.post('/', authorize('admin', 'doctor'), createPatient);
r.get('/', authorize('admin', 'doctor'), listPatients);
r.get('/:id', authorize('admin', 'doctor', 'patient'), getPatient);
r.put('/:id', authorize('admin', 'doctor', 'patient'), updatePatient);
r.delete('/:id', authorize('admin'), deletePatient);

export default r;
