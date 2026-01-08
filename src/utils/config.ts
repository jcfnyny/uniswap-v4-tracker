import dotenv from 'dotenv';
import { Address } from 'viem';
import { Config } from '../types';

dotenv.config();

export function loadConfig(): Config {
  const rpcUrl = process.env.RPC_URL;
  const graphApiKey = process.env.GRAPH_API_KEY;
  const walletAddress = process.env.WALLET_ADDRESS as Address;
  const positionManagerAddress = process.env.POSITION_MANAGER_ADDRESS as Address;

  if (!rpcUrl) {
    throw new Error('RPC_URL is required in .env file');
  }

  if (!graphApiKey) {
    throw new Error('GRAPH_API_KEY is required in .env file');
  }

  if (!walletAddress) {
    throw new Error('WALLET_ADDRESS is required in .env file');
  }

  if (!positionManagerAddress) {
    throw new Error('POSITION_MANAGER_ADDRESS is required in .env file');
  }

  return {
    rpcUrl,
    chain: process.env.CHAIN || 'mainnet',
    graphApiKey,
    walletAddress,
    positionManagerAddress,
    stateViewAddress: (process.env.STATE_VIEW_ADDRESS || '0x0000000000000000000000000000000000000000') as Address,
    dbPath: process.env.DB_PATH || './data/positions.db',
    trackIntervalMinutes: parseInt(process.env.TRACK_INTERVAL_MINUTES || '60'),
    enableDailySnapshots: process.env.ENABLE_DAILY_SNAPSHOTS === 'true',
    coingeckoApiKey: process.env.COINGECKO_API_KEY,
  };
}

export const config = loadConfig();
