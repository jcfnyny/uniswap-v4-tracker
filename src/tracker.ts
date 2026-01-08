import cron from 'node-cron';
import { PositionTracker } from './services/tracker';
import { config } from './utils/config';

async function main() {
  console.log('🦄 Uniswap V4 Position Tracker Starting...\n');

  // Initialize tracker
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

  try {
    // Discover positions on startup
    console.log('Discovering positions...');
    const tokenIds = await tracker.discoverPositions();

    if (tokenIds.length === 0) {
      console.log('No positions found for this wallet.');
      process.exit(0);
    }

    // Initial tracking
    console.log('\nPerforming initial position tracking...');
    await tracker.trackAllPositions();

    // Calculate daily P&L for each position
    console.log('\nCalculating daily P&L...');
    for (const tokenId of tokenIds) {
      await tracker.calculateDailyPnL(tokenId);
    }

    // Show summary
    await tracker.getAllPositionsSummary();

    // Setup scheduled tracking
    const cronExpression = `*/${config.trackIntervalMinutes} * * * *`;

    console.log(`\nScheduling position tracking every ${config.trackIntervalMinutes} minutes...`);
    console.log('Press Ctrl+C to stop.\n');

    cron.schedule(cronExpression, async () => {
      console.log(`\n[${new Date().toISOString()}] Running scheduled position tracking...`);

      try {
        await tracker.trackAllPositions();

        // Calculate daily P&L if enabled
        if (config.enableDailySnapshots) {
          for (const tokenId of tokenIds) {
            await tracker.calculateDailyPnL(tokenId);
          }
        }

        await tracker.getAllPositionsSummary();
      } catch (error) {
        console.error('Error in scheduled tracking:', error);
      }
    });

    // Daily summary at midnight
    cron.schedule('0 0 * * *', async () => {
      console.log('\n=== Daily Summary Report ===\n');
      await tracker.getAllPositionsSummary();
    });

    // Graceful shutdown
    process.on('SIGINT', () => {
      console.log('\n\nShutting down gracefully...');
      tracker.close();
      process.exit(0);
    });

  } catch (error) {
    console.error('Fatal error:', error);
    tracker.close();
    process.exit(1);
  }
}

// Run the tracker
main().catch((error) => {
  console.error('Unhandled error:', error);
  process.exit(1);
});
