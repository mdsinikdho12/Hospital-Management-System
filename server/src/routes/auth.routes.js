import { Router } from 'express';
import {
  changePassword,
  login,
  register,
} from '../controllers/auth.controller.js';
import { protect } from '../middleware/authMiddleware.js';

const r = Router();

r.post('/register', register);
r.post('/login', login);
r.put('/change-password', protect, changePassword);

export default r;
