/**
 * Example Usage Script
 * 
 * This demonstrates how to use the Position Tracker programmatically
 * in your own applications.
 */

import { PositionTracker } from './services/tracker';
import { Address } from 'viem';

async function exampleUsage() {
  // Initialize the tracker
  const tracker = new PositionTracker(
    'https://mainnet.infura.io/v3/YOUR_KEY',  // RPC URL
    'YOUR_GRAPH_API_KEY',                      // The Graph API key
    './data/positions.db',                     // Database path
    '0xYourWalletAddress' as Address,         // Wallet to track
    '0x000000000004444c5dc75cb358380d2e3de08a90' as Address,  // Position Manager
    '0x0000000000000000000000000000000000000000' as Address,  // State View
    'mainnet',                                 // Chain
    'YOUR_COINGECKO_KEY'                       // Optional CoinGecko key
  );

  try {
    // Example 1: Discover all positions
    console.log('=== Example 1: Discover Positions ===');
    const positions = await tracker.discoverPositions();
    console.log(`Found ${positions.length} positions`);

    if (positions.length === 0) {
      console.log('No positions to track');
      return;
    }

    // Example 2: Track a specific position
    console.log('\n=== Example 2: Track Specific Position ===');
    const tokenId = positions[0];
    const snapshot = await tracker.trackPosition(tokenId);
    
    if (snapshot) {
      console.log('Position snapshot:', {
        tokenId: snapshot.tokenId.toString(),
        totalValueUSD: snapshot.totalValueUSD,
        inRange: snapshot.inRange,
        timestamp: new Date(snapshot.timestamp * 1000).toISOString(),
      });
    }

    // Example 3: Get position metrics
    console.log('\n=== Example 3: Position Metrics ===');
    const metrics = tracker.getPositionMetrics(tokenId);
    
    if (metrics) {
      console.log('Position metrics:', {
        currentValueUSD: metrics.currentValueUSD,
        totalFeesEarnedUSD: metrics.totalFeesEarnedUSD,
        apr: metrics.apr,
        daysActive: metrics.daysActive,
      });
    }

    // Example 4: Calculate daily P&L
    console.log('\n=== Example 4: Daily P&L ===');
    await tracker.calculateDailyPnL(tokenId);

    // Example 5: Get position summary
    console.log('\n=== Example 5: Position Summary ===');
    await tracker.getPositionSummary(tokenId);

    // Example 6: Track all positions
    console.log('\n=== Example 6: Track All Positions ===');
    await tracker.trackAllPositions();

    // Example 7: Get portfolio summary
    console.log('\n=== Example 7: Portfolio Summary ===');
    await tracker.getAllPositionsSummary();

  } catch (error) {
    console.error('Error in example usage:', error);
  } finally {
    // Always close the tracker to release database connection
    tracker.close();
  }
}

// Run examples if called directly
if (require.main === module) {
  exampleUsage().catch(console.error);
}

export { exampleUsage };
