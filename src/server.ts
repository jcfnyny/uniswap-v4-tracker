import express from 'express';
import cors from 'cors';
import path from 'path';
import { PositionTracker } from './services/tracker';
import { createApiRoutes } from './api/routes';
import { config } from './utils/config';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize PositionTracker
const tracker = new PositionTracker(
  config.rpcUrl,
  config.graphApiKey,
  config.dbPath,
  config.walletAddress,
  config.positionManagerAddress,
  config.stateViewAddress,
  config.chain,
  config.coingeckoApiKey
);

// API routes
app.use('/api', createApiRoutes(tracker, config.walletAddress));

// Serve static files from React build in production
const webDistPath = path.join(__dirname, '..', 'web', 'dist');
app.use(express.static(webDistPath));

// Fallback to index.html for SPA routing
app.get('*', (req, res) => {
  // Don't serve index.html for API routes
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'Not found' });
  }
  res.sendFile(path.join(webDistPath, 'index.html'));
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down server...');
  tracker.close();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\nShutting down server...');
  tracker.close();
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`API available at http://localhost:${PORT}/api`);
  console.log(`Wallet: ${config.walletAddress}`);
});
