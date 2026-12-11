import { Router } from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  createRecord,
  getPatientRecords,
  getRecord,
  updateRecord,
  deleteRecord,
} from '../controllers/recod.controller.js';

const r = Router();
r.use(protect);
r.post('/', authorize('doctor'), createRecord);
r.get('/patient/:patientId', getPatientRecords);
r.get('/:id', getRecord);
r.put('/:id', authorize('doctor'), updateRecord);
r.delete('/:id', authorize('admin'), deleteRecord);

export default r;
