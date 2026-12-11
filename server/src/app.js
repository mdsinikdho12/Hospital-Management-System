import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import userRoutes from './routes/user.route.js';
import doctorRoutes from './routes/doctor.routes.js';
import patientRoutes from './routes/patient.routes.js';
import appointmentRoutes from './routes/appointment.routes.js';
import recordRoutes from './routes/record.routes.js';
import { errorHandler } from './middleware/error.js';

// create app
const app = express();

// security helmet set http header
app.use(helmet());

app.use(cors({
  origin: (origin, callback) => {
    const allowed = process.env.CLIENT_URL
      ? process.env.CLIENT_URL.split(',').map((item) => item.trim())
      : ['http://localhost:5173', 'http://localhost:3000'];
    if (!origin || allowed.includes(origin)) return callback(null, true);
    callback(new Error('Origin not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// request logger
app.use(morgan('dev'));

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/doctors', doctorRoutes);
app.use('/api/v1/patients', patientRoutes);
app.use('/api/v1/appointments', appointmentRoutes);
app.use('/api/v1/records', recordRoutes);

app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'Server is running',
    timestamp: new Date(),
  });
});

const endpoints = [
  { method: 'GET', path: '/', authRequired: false, description: 'API endpoint list' },
  { method: 'GET', path: '/api/health', authRequired: false, description: 'Server health check' },
  { method: 'POST', path: '/api/v1/auth/register', authRequired: false, description: 'Register a patient account' },
  { method: 'POST', path: '/api/v1/auth/login', authRequired: false, description: 'Log in and receive a token' },
  { method: 'PUT', path: '/api/v1/auth/change-password', authRequired: true, description: 'Change password; send a Bearer token' },
];

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to My Backend API',
    endpoints,
  });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'Server is running',
    timestamp: new Date(),
  });
});
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});
app.use(errorHandler);
export default app;
