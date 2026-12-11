import { Router } from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import {
  listUsers,
  getUser,
  updateUser,
  setUserStatus,
  deleteUser,
  resetUserPassword,
} from '../controllers/user.controller.js';

const r = Router();

r.use(protect, authorize('admin'));
r.get('/', listUsers);
r.get('/:id', getUser);
r.put('/:id', updateUser);
r.patch('/:id/status', setUserStatus);
r.patch('/:id/reset-password', resetUserPassword);
r.delete('/:id', deleteUser);

export default r;