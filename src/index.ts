#!/usr/bin/env node

import { PositionTracker } from './services/tracker';
import { config } from './utils/config';

const args = process.argv.slice(2);
const command = args[0];

async function cli() {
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
    switch (command) {
      case 'discover':
        console.log('Discovering positions...');
        await tracker.discoverPositions();
        break;

      case 'track':
        const tokenId = args[1];
        if (!tokenId) {
          console.error('Usage: npm run dev track <tokenId>');
          process.exit(1);
        }
        await tracker.trackPosition(BigInt(tokenId));
        break;

      case 'track-all':
        await tracker.trackAllPositions();
        break;

      case 'summary':
        const summaryTokenId = args[1];
        if (summaryTokenId) {
          await tracker.getPositionSummary(BigInt(summaryTokenId));
        } else {
          await tracker.getAllPositionsSummary();
        }
        break;

      case 'pnl':
        const pnlTokenId = args[1];
        if (!pnlTokenId) {
          console.error('Usage: npm run dev pnl <tokenId>');
          process.exit(1);
        }
        await tracker.calculateDailyPnL(BigInt(pnlTokenId));
        break;

      case 'help':
      default:
        console.log(`
Uniswap V4 Position Tracker CLI

Commands:
  discover      - Discover all positions for the configured wallet
  track <id>    - Track a specific position by token ID
  track-all     - Track all discovered positions
  summary [id]  - Show summary for a position or all positions
  pnl <id>      - Calculate daily P&L for a position
  help          - Show this help message

Examples:
  npm run dev discover
  npm run dev track 12345
  npm run dev track-all
  npm run dev summary
  npm run dev summary 12345
  npm run dev pnl 12345
        `);
    }
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  } finally {
    tracker.close();
  }
}

cli();
