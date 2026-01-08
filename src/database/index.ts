import Database from 'better-sqlite3';
import { PositionSnapshot, DailyPnL, PositionMetrics } from '../types';
import path from 'path';
import fs from 'fs';

export class DatabaseService {
  private db: Database.Database;

  constructor(dbPath: string) {
    // Ensure directory exists
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    this.db = new Database(dbPath);
    this.initializeTables();
  }

  private initializeTables(): void {
    // Create positions table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS positions (
        token_id TEXT PRIMARY KEY,
        owner TEXT NOT NULL,
        pool_id TEXT NOT NULL,
        currency0 TEXT NOT NULL,
        currency1 TEXT NOT NULL,
        fee INTEGER NOT NULL,
        tick_spacing INTEGER NOT NULL,
        hooks TEXT NOT NULL,
        tick_lower INTEGER NOT NULL,
        tick_upper INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        last_updated INTEGER NOT NULL
      )
    `);

    // Create snapshots table for historical tracking
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp INTEGER NOT NULL,
        token_id TEXT NOT NULL,
        liquidity TEXT NOT NULL,
        token0_amount TEXT NOT NULL,
        token1_amount TEXT NOT NULL,
        unclaimed_fees0 TEXT NOT NULL,
        unclaimed_fees1 TEXT NOT NULL,
        token0_price_usd REAL NOT NULL,
        token1_price_usd REAL NOT NULL,
        total_value_usd REAL NOT NULL,
        tick INTEGER NOT NULL,
        in_range INTEGER NOT NULL,
        FOREIGN KEY (token_id) REFERENCES positions(token_id)
      )
    `);

    // Create daily P&L table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS daily_pnl (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        token_id TEXT NOT NULL,
        start_value_usd REAL NOT NULL,
        end_value_usd REAL NOT NULL,
        fees_earned_usd REAL NOT NULL,
        price_change_usd REAL NOT NULL,
        total_pnl_usd REAL NOT NULL,
        percentage_change REAL NOT NULL,
        UNIQUE(date, token_id),
        FOREIGN KEY (token_id) REFERENCES positions(token_id)
      )
    `);

    // Create indexes
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_snapshots_timestamp ON snapshots(timestamp);
      CREATE INDEX IF NOT EXISTS idx_snapshots_token_id ON snapshots(token_id);
      CREATE INDEX IF NOT EXISTS idx_daily_pnl_date ON daily_pnl(date);
      CREATE INDEX IF NOT EXISTS idx_daily_pnl_token_id ON daily_pnl(token_id);
    `);
  }

  /**
   * Save or update position
   */
  savePosition(
    tokenId: bigint,
    owner: string,
    poolId: string,
    currency0: string,
    currency1: string,
    fee: number,
    tickSpacing: number,
    hooks: string,
    tickLower: number,
    tickUpper: number
  ): void {
    const now = Math.floor(Date.now() / 1000);

    const stmt = this.db.prepare(`
      INSERT INTO positions (
        token_id, owner, pool_id, currency0, currency1, fee, tick_spacing, 
        hooks, tick_lower, tick_upper, created_at, last_updated
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(token_id) DO UPDATE SET
        last_updated = excluded.last_updated
    `);

    stmt.run(
      tokenId.toString(),
      owner,
      poolId,
      currency0,
      currency1,
      fee,
      tickSpacing,
      hooks,
      tickLower,
      tickUpper,
      now,
      now
    );
  }

  /**
   * Save snapshot
   */
  saveSnapshot(snapshot: PositionSnapshot): void {
    const stmt = this.db.prepare(`
      INSERT INTO snapshots (
        timestamp, token_id, liquidity, token0_amount, token1_amount,
        unclaimed_fees0, unclaimed_fees1, token0_price_usd, token1_price_usd,
        total_value_usd, tick, in_range
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      snapshot.timestamp,
      snapshot.tokenId.toString(),
      snapshot.liquidity.toString(),
      snapshot.token0Amount.toString(),
      snapshot.token1Amount.toString(),
      snapshot.unclaimedFees0.toString(),
      snapshot.unclaimedFees1.toString(),
      snapshot.token0PriceUSD,
      snapshot.token1PriceUSD,
      snapshot.totalValueUSD,
      snapshot.tick,
      snapshot.inRange ? 1 : 0
    );
  }

  /**
   * Save daily P&L
   */
  saveDailyPnL(pnl: DailyPnL): void {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO daily_pnl (
        date, token_id, start_value_usd, end_value_usd, fees_earned_usd,
        price_change_usd, total_pnl_usd, percentage_change
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      pnl.date,
      pnl.tokenId.toString(),
      pnl.startValueUSD,
      pnl.endValueUSD,
      pnl.feesEarnedUSD,
      pnl.priceChangeUSD,
      pnl.totalPnLUSD,
      pnl.percentageChange
    );
  }

  /**
   * Get latest snapshot for a position
   */
  getLatestSnapshot(tokenId: bigint): PositionSnapshot | null {
    const stmt = this.db.prepare(`
      SELECT * FROM snapshots 
      WHERE token_id = ? 
      ORDER BY timestamp DESC 
      LIMIT 1
    `);

    const row = stmt.get(tokenId.toString()) as any;
    if (!row) return null;

    return this.rowToSnapshot(row);
  }

  /**
   * Get snapshots for a date range
   */
  getSnapshotsForDateRange(
    tokenId: bigint,
    startTimestamp: number,
    endTimestamp: number
  ): PositionSnapshot[] {
    const stmt = this.db.prepare(`
      SELECT * FROM snapshots 
      WHERE token_id = ? AND timestamp >= ? AND timestamp <= ?
      ORDER BY timestamp ASC
    `);

    const rows = stmt.all(tokenId.toString(), startTimestamp, endTimestamp) as any[];
    return rows.map(row => this.rowToSnapshot(row));
  }

  /**
   * Get daily P&L for a position
   */
  getDailyPnL(tokenId: bigint, days: number = 30): DailyPnL[] {
    const stmt = this.db.prepare(`
      SELECT * FROM daily_pnl 
      WHERE token_id = ? 
      ORDER BY date DESC 
      LIMIT ?
    `);

    const rows = stmt.all(tokenId.toString(), days) as any[];
    return rows.map(row => ({
      date: row.date,
      tokenId: BigInt(row.token_id),
      startValueUSD: row.start_value_usd,
      endValueUSD: row.end_value_usd,
      feesEarnedUSD: row.fees_earned_usd,
      priceChangeUSD: row.price_change_usd,
      totalPnLUSD: row.total_pnl_usd,
      percentageChange: row.percentage_change,
    }));
  }

  /**
   * Get all tracked positions
   */
  getAllPositions(): any[] {
    const stmt = this.db.prepare(`
      SELECT * FROM positions ORDER BY last_updated DESC
    `);

    return stmt.all();
  }

  /**
   * Calculate position metrics
   */
  getPositionMetrics(tokenId: bigint): PositionMetrics | null {
    const snapshots = this.getSnapshotsForDateRange(
      tokenId,
      0,
      Math.floor(Date.now() / 1000)
    );

    if (snapshots.length === 0) return null;

    const firstSnapshot = snapshots[0];
    const latestSnapshot = snapshots[snapshots.length - 1];

    const daysActive = Math.floor(
      (latestSnapshot.timestamp - firstSnapshot.timestamp) / 86400
    );

    // Calculate total fees earned
    let totalFeesEarnedUSD = 0;
    for (let i = 1; i < snapshots.length; i++) {
      const prev = snapshots[i - 1];
      const curr = snapshots[i];
      
      // Fees earned = increase in unclaimed fees
      const fees0Earned = Number(curr.unclaimedFees0 - prev.unclaimedFees0);
      const fees1Earned = Number(curr.unclaimedFees1 - prev.unclaimedFees1);
      
      totalFeesEarnedUSD += fees0Earned * curr.token0PriceUSD;
      totalFeesEarnedUSD += fees1Earned * curr.token1PriceUSD;
    }

    const currentValueUSD = latestSnapshot.totalValueUSD;
    const initialValueUSD = firstSnapshot.totalValueUSD;
    const unrealizedPnLUSD = currentValueUSD - initialValueUSD + totalFeesEarnedUSD;
    const unrealizedPnLPercent = (unrealizedPnLUSD / initialValueUSD) * 100;
    const averageDailyFees = daysActive > 0 ? totalFeesEarnedUSD / daysActive : 0;
    const apr = daysActive > 0 && initialValueUSD > 0
      ? (totalFeesEarnedUSD / daysActive * 365 / initialValueUSD) * 100
      : 0;

    return {
      tokenId,
      currentValueUSD,
      totalFeesEarnedUSD,
      initialValueUSD,
      unrealizedPnLUSD,
      unrealizedPnLPercent,
      daysActive,
      averageDailyFees,
      apr,
    };
  }

  /**
   * Close database connection
   */
  close(): void {
    this.db.close();
  }

  private rowToSnapshot(row: any): PositionSnapshot {
    return {
      timestamp: row.timestamp,
      tokenId: BigInt(row.token_id),
      liquidity: BigInt(row.liquidity),
      token0Amount: BigInt(row.token0_amount),
      token1Amount: BigInt(row.token1_amount),
      unclaimedFees0: BigInt(row.unclaimed_fees0),
      unclaimedFees1: BigInt(row.unclaimed_fees1),
      token0PriceUSD: row.token0_price_usd,
      token1PriceUSD: row.token1_price_usd,
      totalValueUSD: row.total_value_usd,
      tick: row.tick,
      inRange: row.in_range === 1,
    };
  }
}
