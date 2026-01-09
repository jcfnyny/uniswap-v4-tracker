import { Address } from 'viem';
import { BlockchainService } from './blockchain';
import { SubgraphService } from './subgraph';
import { PriceService } from './price';
import { DatabaseService } from '../database';
import {
  PositionSnapshot,
  DailyPnL,
  PositionMetrics,
} from '../types';
import {
  calculateUnclaimedFees,
  getTokenAmountsFromLiquidity,
  tokenAmountToNumber,
  isPositionInRange,
  formatUSD,
  formatPercentage,
} from '../utils/calculations';

export class PositionTracker {
  private blockchain: BlockchainService;
  private subgraph: SubgraphService;
  private price: PriceService;
  private database: DatabaseService;
  private walletAddress: Address;

  constructor(
    rpcUrl: string,
    graphApiKey: string,
    dbPath: string,
    walletAddress: Address,
    positionManagerAddress: Address,
    stateViewAddress: Address,
    chain: string = 'mainnet',
    coingeckoApiKey?: string
  ) {
    this.blockchain = new BlockchainService(rpcUrl, positionManagerAddress, stateViewAddress);
    this.subgraph = new SubgraphService(graphApiKey, chain);
    this.price = new PriceService(coingeckoApiKey);
    this.database = new DatabaseService(dbPath);
    this.walletAddress = walletAddress;
  }

  /**
   * Discover and track all positions for the wallet
   */
  async discoverPositions(walletAddress?: string): Promise<bigint[]> {
    const targetWallet = (walletAddress || this.walletAddress) as Address;
    console.log(`Discovering positions for wallet: ${targetWallet}`);

    try {
      const tokenIds = await this.subgraph.getPositionIds(targetWallet);
      console.log(`Found ${tokenIds.length} positions`);

      for (const tokenId of tokenIds) {
        await this.savePositionDetails(tokenId, targetWallet);
      }

      return tokenIds;
    } catch (error) {
      console.error('Error discovering positions:', error);
      throw error;
    }
  }

  /**
   * Save position details to database
   */
  private async savePositionDetails(tokenId: bigint, owner?: string): Promise<void> {
    try {
      const details = await this.blockchain.getPositionDetails(tokenId);

      // Calculate pool ID using keccak256 hash
      const poolId = this.blockchain.getPoolId(
        details.poolKey.currency0,
        details.poolKey.currency1,
        details.poolKey.fee,
        details.poolKey.tickSpacing,
        details.poolKey.hooks
      );

      this.database.savePosition(
        tokenId,
        owner || this.walletAddress,
        poolId,
        details.poolKey.currency0,
        details.poolKey.currency1,
        details.poolKey.fee,
        details.poolKey.tickSpacing,
        details.poolKey.hooks,
        details.tickLower,
        details.tickUpper
      );

      console.log(`Saved position ${tokenId} to database`);
    } catch (error) {
      console.error(`Error fetching blockchain details for position ${tokenId}, saving minimal data`);

      // Save minimal position data even without blockchain details
      this.database.savePosition(
        tokenId,
        owner || this.walletAddress,
        'unknown',
        '0x0000000000000000000000000000000000000000',
        '0x0000000000000000000000000000000000000000',
        0,
        0,
        '0x0000000000000000000000000000000000000000',
        0,
        0
      );
      console.log(`Saved minimal position ${tokenId} to database`);
    }
  }

  /**
   * Track a single position and create snapshot
   */
  async trackPosition(tokenId: bigint): Promise<PositionSnapshot | null> {
    try {
      console.log(`Tracking position ${tokenId}...`);

      // Get position details from blockchain
      const details = await this.blockchain.getPositionDetails(tokenId);

      // Calculate pool ID using keccak256 hash
      const poolId = this.blockchain.getPoolId(
        details.poolKey.currency0,
        details.poolKey.currency1,
        details.poolKey.fee,
        details.poolKey.tickSpacing,
        details.poolKey.hooks
      );

      // Get pool state
      const poolState = await this.blockchain.getPoolState(poolId);

      // Get position info
      const positionInfo = await this.blockchain.getPositionInfo(
        poolId,
        this.walletAddress,
        details.tickLower,
        details.tickUpper
      );

      // Get current fee growth inside
      const feeGrowthInside = await this.blockchain.getFeeGrowthInside(
        poolId,
        details.tickLower,
        details.tickUpper
      );

      // Calculate unclaimed fees
      const { fee0, fee1 } = calculateUnclaimedFees(
        details.liquidity,
        feeGrowthInside.feeGrowthInside0X128,
        feeGrowthInside.feeGrowthInside1X128,
        positionInfo.feeGrowthInside0LastX128,
        positionInfo.feeGrowthInside1LastX128
      );

      // Calculate token amounts
      const { amount0, amount1 } = getTokenAmountsFromLiquidity(
        details.liquidity,
        poolState.sqrtPriceX96,
        details.tickLower,
        details.tickUpper,
        poolState.tick
      );

      // Get token prices
      const [token0Price, token1Price] = await Promise.all([
        this.price.getTokenPrice(details.poolKey.currency0),
        this.price.getTokenPrice(details.poolKey.currency1),
      ]);

      // Calculate USD values (assuming 18 decimals - adjust based on actual token)
      const amount0USD = tokenAmountToNumber(amount0, 18) * token0Price.priceUSD;
      const amount1USD = tokenAmountToNumber(amount1, 18) * token1Price.priceUSD;
      const totalValueUSD = amount0USD + amount1USD;

      // Check if position is in range
      const inRange = isPositionInRange(poolState.tick, details.tickLower, details.tickUpper);

      // Create snapshot
      const snapshot: PositionSnapshot = {
        timestamp: Math.floor(Date.now() / 1000),
        tokenId,
        liquidity: details.liquidity,
        token0Amount: amount0,
        token1Amount: amount1,
        unclaimedFees0: fee0,
        unclaimedFees1: fee1,
        token0PriceUSD: token0Price.priceUSD,
        token1PriceUSD: token1Price.priceUSD,
        totalValueUSD,
        tick: poolState.tick,
        inRange,
      };

      // Save to database
      this.database.saveSnapshot(snapshot);

      console.log(`Position ${tokenId}:`);
      console.log(`  Total Value: ${formatUSD(totalValueUSD)}`);
      console.log(`  In Range: ${inRange ? 'Yes' : 'No'}`);
      console.log(`  Current Tick: ${poolState.tick}`);

      return snapshot;
    } catch (error) {
      console.error(`Error tracking position ${tokenId}:`, error);
      return null;
    }
  }

  /**
   * Track all positions
   */
  async trackAllPositions(): Promise<void> {
    console.log('\n=== Tracking All Positions ===\n');

    const positions = this.database.getAllPositions();

    for (const position of positions) {
      await this.trackPosition(BigInt(position.token_id));
    }
  }

  /**
   * Calculate daily P&L
   */
  async calculateDailyPnL(tokenId: bigint): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    const startOfDay = Math.floor(new Date(today).getTime() / 1000);
    const endOfDay = startOfDay + 86400;

    // Get snapshots for today
    const snapshots = this.database.getSnapshotsForDateRange(tokenId, startOfDay, endOfDay);

    if (snapshots.length < 2) {
      console.log(`Not enough snapshots for daily P&L calculation for position ${tokenId}`);
      return;
    }

    const startSnapshot = snapshots[0];
    const endSnapshot = snapshots[snapshots.length - 1];

    const startValueUSD = startSnapshot.totalValueUSD;
    const endValueUSD = endSnapshot.totalValueUSD;

    // Calculate fees earned today
    const feesEarnedUSD =
      tokenAmountToNumber(
        endSnapshot.unclaimedFees0 - startSnapshot.unclaimedFees0,
        18
      ) * endSnapshot.token0PriceUSD +
      tokenAmountToNumber(
        endSnapshot.unclaimedFees1 - startSnapshot.unclaimedFees1,
        18
      ) * endSnapshot.token1PriceUSD;

    const priceChangeUSD = endValueUSD - startValueUSD;
    const totalPnLUSD = feesEarnedUSD + priceChangeUSD;
    const percentageChange = (totalPnLUSD / startValueUSD) * 100;

    const pnl: DailyPnL = {
      date: today,
      tokenId,
      startValueUSD,
      endValueUSD,
      feesEarnedUSD,
      priceChangeUSD,
      totalPnLUSD,
      percentageChange,
    };

    this.database.saveDailyPnL(pnl);

    console.log(`\nDaily P&L for Position ${tokenId} (${today}):`);
    console.log(`  Start Value: ${formatUSD(startValueUSD)}`);
    console.log(`  End Value: ${formatUSD(endValueUSD)}`);
    console.log(`  Fees Earned: ${formatUSD(feesEarnedUSD)}`);
    console.log(`  Price Change: ${formatUSD(priceChangeUSD)}`);
    console.log(`  Total P&L: ${formatUSD(totalPnLUSD)} (${formatPercentage(percentageChange)})`);
  }

  /**
   * Get position metrics
   */
  getPositionMetrics(tokenId: bigint): PositionMetrics | null {
    return this.database.getPositionMetrics(tokenId);
  }

  /**
   * Get position summary report
   */
  async getPositionSummary(tokenId: bigint): Promise<void> {
    const metrics = this.getPositionMetrics(tokenId);

    if (!metrics) {
      console.log(`No metrics found for position ${tokenId}`);
      return;
    }

    console.log(`\n=== Position ${tokenId} Summary ===`);
    console.log(`Current Value: ${formatUSD(metrics.currentValueUSD)}`);
    console.log(`Initial Value: ${formatUSD(metrics.initialValueUSD)}`);
    console.log(`Total Fees Earned: ${formatUSD(metrics.totalFeesEarnedUSD)}`);
    console.log(
      `Unrealized P&L: ${formatUSD(metrics.unrealizedPnLUSD)} (${formatPercentage(metrics.unrealizedPnLPercent)})`
    );
    console.log(`Days Active: ${metrics.daysActive}`);
    console.log(`Average Daily Fees: ${formatUSD(metrics.averageDailyFees)}`);
    console.log(`APR: ${metrics.apr.toFixed(2)}%`);

    // Get recent daily P&L
    const dailyPnL = this.database.getDailyPnL(tokenId, 7);
    if (dailyPnL.length > 0) {
      console.log(`\nRecent Daily P&L:`);
      dailyPnL.forEach((pnl: DailyPnL) => {
        console.log(
          `  ${pnl.date}: ${formatUSD(pnl.totalPnLUSD)} (${formatPercentage(pnl.percentageChange)})`
        );
      });
    }
  }

  /**
   * Get all positions summary
   */
  async getAllPositionsSummary(): Promise<void> {
    const positions = this.database.getAllPositions();

    console.log('\n=== All Positions Summary ===\n');

    let totalValue = 0;
    let totalFees = 0;
    let totalPnL = 0;

    for (const position of positions) {
      const tokenId = BigInt(position.token_id);
      const metrics = this.getPositionMetrics(tokenId);

      if (metrics) {
        totalValue += metrics.currentValueUSD;
        totalFees += metrics.totalFeesEarnedUSD;
        totalPnL += metrics.unrealizedPnLUSD;

        console.log(`Position ${tokenId}:`);
        console.log(`  Value: ${formatUSD(metrics.currentValueUSD)}`);
        console.log(`  Fees: ${formatUSD(metrics.totalFeesEarnedUSD)}`);
        console.log(`  P&L: ${formatUSD(metrics.unrealizedPnLUSD)} (${formatPercentage(metrics.unrealizedPnLPercent)})`);
        console.log(`  APR: ${metrics.apr.toFixed(2)}%\n`);
      }
    }

    console.log('Portfolio Totals:');
    console.log(`  Total Value: ${formatUSD(totalValue)}`);
    console.log(`  Total Fees Earned: ${formatUSD(totalFees)}`);
    console.log(`  Total Unrealized P&L: ${formatUSD(totalPnL)}`);
  }

  /**
   * Get live position data from blockchain
   */
  async getLivePositionData(tokenId: bigint): Promise<{
    tokenId: bigint;
    poolKey: {
      currency0: string;
      currency1: string;
      fee: number;
      tickSpacing: number;
      hooks: string;
    };
    tickLower: number;
    tickUpper: number;
    liquidity: bigint;
    currentTick: number;
    sqrtPriceX96: bigint;
    token0Amount: bigint;
    token1Amount: bigint;
    unclaimedFees0: bigint;
    unclaimedFees1: bigint;
    inRange: boolean;
    token0PriceUSD: number;
    token1PriceUSD: number;
  } | null> {
    try {
      // Get position details from blockchain
      const details = await this.blockchain.getPositionDetails(tokenId);

      // Calculate pool ID using keccak256 hash
      const poolId = this.blockchain.getPoolId(
        details.poolKey.currency0,
        details.poolKey.currency1,
        details.poolKey.fee,
        details.poolKey.tickSpacing,
        details.poolKey.hooks
      );

      // Get pool state
      const poolState = await this.blockchain.getPoolState(poolId);

      // Get fee growth inside
      const feeGrowthInside = await this.blockchain.getFeeGrowthInside(
        poolId,
        details.tickLower,
        details.tickUpper
      );

      // Get position info for fee calculation
      const positionInfo = await this.blockchain.getPositionInfo(
        poolId,
        this.walletAddress,
        details.tickLower,
        details.tickUpper
      );

      // Calculate unclaimed fees
      const { fee0, fee1 } = calculateUnclaimedFees(
        details.liquidity,
        feeGrowthInside.feeGrowthInside0X128,
        feeGrowthInside.feeGrowthInside1X128,
        positionInfo.feeGrowthInside0LastX128,
        positionInfo.feeGrowthInside1LastX128
      );

      // Calculate token amounts
      const { amount0, amount1 } = getTokenAmountsFromLiquidity(
        details.liquidity,
        poolState.sqrtPriceX96,
        details.tickLower,
        details.tickUpper,
        poolState.tick
      );

      // Check if position is in range
      const inRange = isPositionInRange(poolState.tick, details.tickLower, details.tickUpper);

      // Get token prices
      const [token0Price, token1Price] = await Promise.all([
        this.price.getTokenPrice(details.poolKey.currency0),
        this.price.getTokenPrice(details.poolKey.currency1),
      ]);

      return {
        tokenId,
        poolKey: {
          currency0: details.poolKey.currency0,
          currency1: details.poolKey.currency1,
          fee: details.poolKey.fee,
          tickSpacing: details.poolKey.tickSpacing,
          hooks: details.poolKey.hooks,
        },
        tickLower: details.tickLower,
        tickUpper: details.tickUpper,
        liquidity: details.liquidity,
        currentTick: poolState.tick,
        sqrtPriceX96: poolState.sqrtPriceX96,
        token0Amount: amount0,
        token1Amount: amount1,
        unclaimedFees0: fee0,
        unclaimedFees1: fee1,
        inRange,
        token0PriceUSD: token0Price.priceUSD,
        token1PriceUSD: token1Price.priceUSD,
      };
    } catch (error) {
      console.error(`Error getting live position data for ${tokenId}:`, error);
      return null;
    }
  }

  /**
   * Close tracker (cleanup)
   */
  close(): void {
    this.database.close();
  }
}
