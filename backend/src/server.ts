import express from 'express';
import cors from 'cors';
import analyzeRouter from './routes/analyze';
import downloadRouter from './routes/download';

const app = express();
const PORT = process.env.PORT || 5002;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Basic route
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Analysis route
app.use('/api', analyzeRouter);

// Download route
app.use('/api', downloadRouter);

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});