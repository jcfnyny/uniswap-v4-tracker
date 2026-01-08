import { Address } from 'viem';

export interface PoolKey {
  currency0: Address;
  currency1: Address;
  fee: number;
  tickSpacing: number;
  hooks: Address;
}

export interface PositionDetails {
  tokenId: bigint;
  owner: Address;
  poolKey: PoolKey;
  tickLower: number;
  tickUpper: number;
  liquidity: bigint;
  hasSubscriber: boolean;
}

export interface PositionInfo {
  liquidity: bigint;
  feeGrowthInside0LastX128: bigint;
  feeGrowthInside1LastX128: bigint;
}

export interface PoolState {
  sqrtPriceX96: bigint;
  tick: number;
  liquidity: bigint;
  protocolFee: number;
  lpFee: number;
  feeGrowthGlobal0X128: bigint;
  feeGrowthGlobal1X128: bigint;
}

export interface TokenPrice {
  token: Address;
  priceUSD: number;
  timestamp: number;
}

export interface UnclaimedFees {
  amount0: bigint;
  amount1: bigint;
  amount0USD: number;
  amount1USD: number;
  totalUSD: number;
}

export interface PositionValue {
  token0Amount: bigint;
  token1Amount: bigint;
  token0USD: number;
  token1USD: number;
  totalUSD: number;
  unclaimedFeesUSD: number;
  totalValueUSD: number;
}

export interface PositionSnapshot {
  timestamp: number;
  tokenId: bigint;
  liquidity: bigint;
  token0Amount: bigint;
  token1Amount: bigint;
  unclaimedFees0: bigint;
  unclaimedFees1: bigint;
  token0PriceUSD: number;
  token1PriceUSD: number;
  totalValueUSD: number;
  tick: number;
  inRange: boolean;
}

export interface DailyPnL {
  date: string;
  tokenId: bigint;
  startValueUSD: number;
  endValueUSD: number;
  feesEarnedUSD: number;
  priceChangeUSD: number;
  totalPnLUSD: number;
  percentageChange: number;
}

export interface PositionMetrics {
  tokenId: bigint;
  currentValueUSD: number;
  totalFeesEarnedUSD: number;
  initialValueUSD: number;
  unrealizedPnLUSD: number;
  unrealizedPnLPercent: number;
  daysActive: number;
  averageDailyFees: number;
  apr: number;
}

export interface SubgraphPosition {
  id: string;
  tokenId: string;
  owner: string;
}

export interface SubgraphPool {
  id: string;
  token0: {
    id: string;
    symbol: string;
    decimals: string;
  };
  token1: {
    id: string;
    symbol: string;
    decimals: string;
  };
  sqrtPrice: string;
  liquidity: string;
  tick: string;
  feeTier: string;
}

export interface Config {
  rpcUrl: string;
  chain: string;
  graphApiKey: string;
  walletAddress: Address;
  positionManagerAddress: Address;
  stateViewAddress: Address;
  dbPath: string;
  trackIntervalMinutes: number;
  enableDailySnapshots: boolean;
  coingeckoApiKey?: string;
}
