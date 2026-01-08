import { request, gql } from 'graphql-request';
import { Address } from 'viem';
import { SubgraphPosition } from '../types';

export class SubgraphService {
  private endpoint: string;

  constructor(graphApiKey: string, chain: string = 'mainnet') {
    // Uniswap V4 Subgraph endpoints
    const subgraphIds: Record<string, string> = {
      mainnet: 'DiYPVdygkfjDWhbxGSqAQxwBKmfKnkWQojqeM2rkLb3G',
      sepolia: 'DiYPVdygkfjDWhbxGSqAQxwBKmfKnkWQojqeM2rkLb3G',
      unichain: 'EoCvJ5tyMLMJcTnLQwWpjAtPdn74PcrZgzfcT5bYxNBH',
    };

    const subgraphId = subgraphIds[chain] || subgraphIds.mainnet;
    this.endpoint = `https://gateway.thegraph.com/api/${graphApiKey}/subgraphs/id/${subgraphId}`;
  }

  /**
   * Get all position IDs owned by an address
   */
  async getPositionIds(owner: Address): Promise<bigint[]> {
    const query = gql`
      query GetPositions($owner: String!) {
        positions(where: { owner: $owner }) {
          tokenId
          owner
          id
        }
      }
    `;

    try {
      const data = await request<{ positions: SubgraphPosition[] }>(
        this.endpoint,
        query,
        { owner: owner.toLowerCase() }
      );

      return data.positions.map(p => BigInt(p.tokenId));
    } catch (error) {
      console.error('Error fetching positions from subgraph:', error);
      throw error;
    }
  }

  /**
   * Get pool information by pool ID
   */
  async getPoolInfo(poolId: string): Promise<any> {
    const query = gql`
      query GetPool($poolId: String!) {
        pool(id: $poolId) {
          id
          token0 {
            id
            symbol
            decimals
            name
          }
          token1 {
            id
            symbol
            decimals
            name
          }
          sqrtPrice
          liquidity
          tick
          feeTier
          txCount
          volumeUSD
          totalValueLockedUSD
        }
      }
    `;

    try {
      const data = await request(this.endpoint, query, { poolId: poolId.toLowerCase() });
      return data;
    } catch (error) {
      console.error('Error fetching pool info from subgraph:', error);
      throw error;
    }
  }

  /**
   * Get pool day data for historical tracking
   */
  async getPoolDayData(poolId: string, days: number = 30): Promise<any[]> {
    const timestampFrom = Math.floor(Date.now() / 1000) - (days * 86400);

    const query = gql`
      query GetPoolDayData($poolId: String!, $timestampFrom: Int!) {
        poolDayDatas(
          first: 1000
          orderBy: date
          orderDirection: desc
          where: { pool: $poolId, date_gt: $timestampFrom }
        ) {
          date
          liquidity
          sqrtPrice
          token0Price
          token1Price
          volumeToken0
          volumeToken1
          volumeUSD
          feesUSD
          txCount
        }
      }
    `;

    try {
      const data = await request<{ poolDayDatas: any[] }>(
        this.endpoint,
        query,
        { poolId, timestampFrom }
      );

      return data.poolDayDatas;
    } catch (error) {
      console.error('Error fetching pool day data from subgraph:', error);
      throw error;
    }
  }

  /**
   * Get global protocol stats
   */
  async getProtocolStats(): Promise<any> {
    const query = gql`
      query GetProtocolStats {
        poolManager(id: "0x000000000004444c5dc75cb358380d2e3de08a90") {
          poolCount
          txCount
          totalVolumeUSD
          totalVolumeETH
          totalValueLockedUSD
          totalValueLockedETH
        }
      }
    `;

    try {
      const data = await request(this.endpoint, query);
      return data;
    } catch (error) {
      console.error('Error fetching protocol stats from subgraph:', error);
      throw error;
    }
  }

  /**
   * Get swaps for a pool
   */
  async getPoolSwaps(poolId: string, limit: number = 100): Promise<any[]> {
    const query = gql`
      query GetPoolSwaps($poolId: String!, $limit: Int!) {
        swaps(
          first: $limit
          orderBy: timestamp
          orderDirection: desc
          where: { pool: $poolId }
        ) {
          id
          timestamp
          sender
          recipient
          amount0
          amount1
          sqrtPriceX96
          tick
          liquidity
          transaction {
            id
            blockNumber
            timestamp
          }
        }
      }
    `;

    try {
      const data = await request<{ swaps: any[] }>(
        this.endpoint,
        query,
        { poolId, limit }
      );

      return data.swaps;
    } catch (error) {
      console.error('Error fetching pool swaps from subgraph:', error);
      throw error;
    }
  }
}
