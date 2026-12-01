import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';

// create app
const app = express();

// security helmet set http header
app.use(helmet());

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// request logger
app.use(morgan('dev'));

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Welcome to My Backend API',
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
