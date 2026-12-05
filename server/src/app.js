import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import authRoutes from './routes/auth.routes.js';

// create app
const app = express();

// security helmet set http header
app.use(helmet());

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// request logger
app.use(morgan('dev'));

app.use('/api/v1/auth', authRoutes);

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
export default app;
