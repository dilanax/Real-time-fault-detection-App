import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import authRoutes from './routes/auth.routes';
import diagnosticRoutes from './routes/diagnostic.routes';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'AutoDiagnose API' });
});

app.use('/api/auth', authRoutes);
app.use('/api/diagnostics', diagnosticRoutes);

app.listen(env.port, () => {
  console.log(`AutoDiagnose API running on port ${env.port}`);
});
