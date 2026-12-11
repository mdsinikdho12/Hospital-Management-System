import { Router } from 'express';
import {
  changePassword,
  login,
  register,
  getProfile,
  forgotPassword,
  resetPassword,
} from '../controllers/auth.controller.js';
import { protect } from '../middleware/authMiddleware.js';

const r = Router();

r.post('/register', register);
r.post('/login', login);
r.get('/me', protect, getProfile);
r.put('/change-password', protect, changePassword);
r.post('/forgot-password', forgotPassword);
r.post('/reset-password/:token', resetPassword);

export default r;
