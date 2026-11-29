import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import connectDB from './src/config/db.js';
import { getJwtSecret } from './src/config/env.js';
import authRoutes from './src/routes/authRoutes.js';
import incidentRoutes from './src/routes/incidentRoutes.js';
import evidenceRoutes from './src/routes/evidenceRoutes.js';

const app = express();
const PORT = process.env.PORT || 5000;

const ALLOWED_ORIGINS = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim())
  : ['http://localhost:5173', 'http://localhost:3000'];

app.use(helmet());
app.disable('x-powered-by');

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
      cb(Object.assign(new Error('Not allowed by CORS'), { status: 403 }));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', globalLimiter);

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'online',
    timestamp: new Date().toISOString(),
    service: 'NewGuard Digital Forensics API',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/evidence', evidenceRoutes);

app.use((err, req, res, next) => {
  const status = err.status || (err.name === 'MulterError' ? 400 : 500);
  const message =
    process.env.NODE_ENV === 'production' && status === 500
      ? 'An internal server error occurred.'
      : err.message || 'An error occurred processing the request.';
  return res.status(status).json({ success: false, message });
});

const startServer = async () => {
  try {
    getJwtSecret();
    await connectDB();
    app.listen(PORT, () => {
      console.log(`[NewGuard] Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error(`[NewGuard Server Error] Startup failed: ${error.message}`);
  }
};

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export default app;