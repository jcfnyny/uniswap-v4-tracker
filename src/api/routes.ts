import { Router, Request, Response } from 'express';
import { PositionTracker } from '../services/tracker';

export function createApiRoutes(tracker: PositionTracker, walletAddress: string): Router {
  const router = Router();

  // Helper to serialize BigInt values
  const serializeBigInt = (obj: any): any => {
    if (obj === null || obj === undefined) return obj;
    if (typeof obj === 'bigint') return obj.toString();
    if (Array.isArray(obj)) return obj.map(serializeBigInt);
    if (typeof obj === 'object') {
      const result: any = {};
      for (const key of Object.keys(obj)) {
        result[key] = serializeBigInt(obj[key]);
      }
      return result;
    }
    return obj;
  };

  // GET /api/positions - List all positions
  router.get('/positions', async (req: Request, res: Response) => {
    try {
      const positions = (tracker as any).database.getAllPositions();

      // Enrich with latest snapshot and metrics
      const enrichedPositions = positions.map((pos: any) => {
        const tokenId = BigInt(pos.token_id);
        const latestSnapshot = (tracker as any).database.getLatestSnapshot(tokenId);
        const metrics = tracker.getPositionMetrics(tokenId);

        return {
          ...pos,
          latestSnapshot: latestSnapshot ? serializeBigInt(latestSnapshot) : null,
          metrics: metrics ? serializeBigInt(metrics) : null,
        };
      });

      res.json(enrichedPositions);
    } catch (error) {
      console.error('Error fetching positions:', error);
      res.status(500).json({ error: 'Failed to fetch positions' });
    }
  });

  // GET /api/positions/:tokenId - Get single position
  router.get('/positions/:tokenId', async (req: Request, res: Response) => {
    try {
      const tokenId = BigInt(req.params.tokenId);
      const positions = (tracker as any).database.getAllPositions();
      const position = positions.find((p: any) => p.token_id === tokenId.toString());

      if (!position) {
        return res.status(404).json({ error: 'Position not found' });
      }

      const latestSnapshot = (tracker as any).database.getLatestSnapshot(tokenId);
      const metrics = tracker.getPositionMetrics(tokenId);

      res.json({
        ...position,
        latestSnapshot: latestSnapshot ? serializeBigInt(latestSnapshot) : null,
        metrics: metrics ? serializeBigInt(metrics) : null,
      });
    } catch (error) {
      console.error('Error fetching position:', error);
      res.status(500).json({ error: 'Failed to fetch position' });
    }
  });

  // GET /api/positions/:tokenId/snapshots - Get snapshot history
  router.get('/positions/:tokenId/snapshots', async (req: Request, res: Response) => {
    try {
      const tokenId = BigInt(req.params.tokenId);
      const limit = parseInt(req.query.limit as string) || 100;

      // Get all snapshots (from beginning of time to now)
      const snapshots = (tracker as any).database.getSnapshotsForDateRange(
        tokenId,
        0,
        Math.floor(Date.now() / 1000)
      );

      // Return most recent first, limited
      const result = snapshots.reverse().slice(0, limit);
      res.json(serializeBigInt(result));
    } catch (error) {
      console.error('Error fetching snapshots:', error);
      res.status(500).json({ error: 'Failed to fetch snapshots' });
    }
  });

  // GET /api/positions/:tokenId/metrics - Get position metrics
  router.get('/positions/:tokenId/metrics', async (req: Request, res: Response) => {
    try {
      const tokenId = BigInt(req.params.tokenId);
      const metrics = tracker.getPositionMetrics(tokenId);

      if (!metrics) {
        return res.status(404).json({ error: 'Metrics not found' });
      }

      res.json(serializeBigInt(metrics));
    } catch (error) {
      console.error('Error fetching metrics:', error);
      res.status(500).json({ error: 'Failed to fetch metrics' });
    }
  });

  // GET /api/positions/:tokenId/live - Get live position data from blockchain
  router.get('/positions/:tokenId/live', async (req: Request, res: Response) => {
    try {
      const tokenId = BigInt(req.params.tokenId);
      const liveData = await tracker.getLivePositionData(tokenId);

      if (!liveData) {
        return res.status(500).json({ error: 'Failed to fetch live position data' });
      }

      res.json(serializeBigInt(liveData));
    } catch (error) {
      console.error('Error fetching live position data:', error);
      res.status(500).json({ error: 'Failed to fetch live position data' });
    }
  });

  // GET /api/positions/:tokenId/pnl - Get daily P&L history
  router.get('/positions/:tokenId/pnl', async (req: Request, res: Response) => {
    try {
      const tokenId = BigInt(req.params.tokenId);
      const days = parseInt(req.query.days as string) || 30;

      const pnlData = (tracker as any).database.getDailyPnL(tokenId, days);
      res.json(serializeBigInt(pnlData));
    } catch (error) {
      console.error('Error fetching P&L:', error);
      res.status(500).json({ error: 'Failed to fetch P&L data' });
    }
  });

  // POST /api/positions/:tokenId/track - Create new snapshot
  router.post('/positions/:tokenId/track', async (req: Request, res: Response) => {
    try {
      const tokenId = BigInt(req.params.tokenId);
      const snapshot = await tracker.trackPosition(tokenId);

      if (!snapshot) {
        return res.status(500).json({ error: 'Failed to track position' });
      }

      res.json(serializeBigInt(snapshot));
    } catch (error) {
      console.error('Error tracking position:', error);
      res.status(500).json({ error: 'Failed to track position' });
    }
  });

  // POST /api/positions/discover - Discover positions for wallet
  router.post('/positions/discover', async (req: Request, res: Response) => {
    try {
      const customWallet = req.body.walletAddress;
      const tokenIds = await tracker.discoverPositions(customWallet);
      res.json({
        tokenIds: tokenIds.map(id => id.toString()),
        count: tokenIds.length,
        walletAddress: customWallet || walletAddress
      });
    } catch (error: any) {
      console.error('Error discovering positions:', error);

      // Check for API key errors
      if (error.message?.includes('API key') || error.message?.includes('auth error')) {
        return res.status(401).json({
          error: 'Invalid Graph API key. Get a free key at https://thegraph.com/studio/'
        });
      }

      res.status(500).json({ error: 'Failed to discover positions' });
    }
  });

  // POST /api/positions/track-all - Track all positions
  router.post('/positions/track-all', async (req: Request, res: Response) => {
    try {
      const positions = (tracker as any).database.getAllPositions();
      const results: any[] = [];

      for (const position of positions) {
        const tokenId = BigInt(position.token_id);
        const snapshot = await tracker.trackPosition(tokenId);
        if (snapshot) {
          results.push(serializeBigInt(snapshot));
        }
      }

      res.json({
        tracked: positions.length,
        successful: results.length,
        snapshots: results
      });
    } catch (error) {
      console.error('Error tracking all positions:', error);
      res.status(500).json({ error: 'Failed to track positions' });
    }
  });

  // GET /api/portfolio/summary - Get portfolio summary
  router.get('/portfolio/summary', async (req: Request, res: Response) => {
    try {
      const positions = (tracker as any).database.getAllPositions();

      let totalValue = 0;
      let totalFees = 0;
      let totalPnL = 0;
      const positionMetrics: any[] = [];

      for (const position of positions) {
        const tokenId = BigInt(position.token_id);
        const metrics = tracker.getPositionMetrics(tokenId);

        if (metrics) {
          totalValue += metrics.currentValueUSD;
          totalFees += metrics.totalFeesEarnedUSD;
          totalPnL += metrics.unrealizedPnLUSD;
          positionMetrics.push(serializeBigInt(metrics));
        }
      }

      res.json({
        totalValueUSD: totalValue,
        totalFeesEarnedUSD: totalFees,
        totalUnrealizedPnLUSD: totalPnL,
        positionCount: positions.length,
        positions: positionMetrics,
      });
    } catch (error) {
      console.error('Error fetching portfolio summary:', error);
      res.status(500).json({ error: 'Failed to fetch portfolio summary' });
    }
  });

  // GET /api/config - Get public config info
  router.get('/config', (req: Request, res: Response) => {
    res.json({
      walletAddress,
    });
  });

  return router;
}
