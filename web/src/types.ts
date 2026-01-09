export interface Position {
  token_id: string;
  owner: string;
  pool_id: string;
  currency0: string;
  currency1: string;
  fee: number;
  tick_spacing: number;
  hooks: string;
  tick_lower: number;
  tick_upper: number;
  created_at: number;
  last_updated: number;
  latestSnapshot: PositionSnapshot | null;
  metrics: PositionMetrics | null;
}

export interface PositionSnapshot {
  timestamp: number;
  tokenId: string;
  liquidity: string;
  token0Amount: string;
  token1Amount: string;
  unclaimedFees0: string;
  unclaimedFees1: string;
  token0PriceUSD: number;
  token1PriceUSD: number;
  totalValueUSD: number;
  tick: number;
  inRange: boolean;
}

export interface PositionMetrics {
  tokenId: string;
  currentValueUSD: number;
  totalFeesEarnedUSD: number;
  initialValueUSD: number;
  unrealizedPnLUSD: number;
  unrealizedPnLPercent: number;
  daysActive: number;
  averageDailyFees: number;
  apr: number;
}

export interface DailyPnL {
  date: string;
  tokenId: string;
  startValueUSD: number;
  endValueUSD: number;
  feesEarnedUSD: number;
  priceChangeUSD: number;
  totalPnLUSD: number;
  percentageChange: number;
}

export interface PortfolioSummary {
  totalValueUSD: number;
  totalFeesEarnedUSD: number;
  totalUnrealizedPnLUSD: number;
  positionCount: number;
  positions: PositionMetrics[];
}

export interface DiscoverResult {
  tokenIds: string[];
  count: number;
  walletAddress: string;
}

export interface TrackAllResult {
  tracked: number;
  successful: number;
  snapshots: PositionSnapshot[];
}

export interface LivePositionData {
  tokenId: string;
  poolKey: {
    currency0: string;
    currency1: string;
    fee: number;
    tickSpacing: number;
    hooks: string;
  };
  tickLower: number;
  tickUpper: number;
  liquidity: string;
  currentTick: number;
  sqrtPriceX96: string;
  token0Amount: string;
  token1Amount: string;
  unclaimedFees0: string;
  unclaimedFees1: string;
  inRange: boolean;
  token0PriceUSD: number;
  token1PriceUSD: number;
}
