import { createPublicClient, http, Address, keccak256, encodeAbiParameters } from 'viem';
import { mainnet } from 'viem/chains';
import { PositionDetails, PoolState, PositionInfo } from '../types';

// ABIs for Uniswap V4 contracts
const POSITION_MANAGER_ABI = [
  {
    name: 'getPoolAndPositionInfo',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    outputs: [
      {
        name: 'poolKey',
        type: 'tuple',
        components: [
          { name: 'currency0', type: 'address' },
          { name: 'currency1', type: 'address' },
          { name: 'fee', type: 'uint24' },
          { name: 'tickSpacing', type: 'int24' },
          { name: 'hooks', type: 'address' },
        ],
      },
      { name: 'info', type: 'uint256' },
    ],
  },
  {
    name: 'getPositionLiquidity',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    outputs: [{ name: 'liquidity', type: 'uint128' }],
  },
] as const;

const STATE_VIEW_ABI = [
  {
    name: 'getPositionInfo',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'poolId', type: 'bytes32' },
      { name: 'owner', type: 'address' },
      { name: 'tickLower', type: 'int24' },
      { name: 'tickUpper', type: 'int24' },
      { name: 'salt', type: 'bytes32' },
    ],
    outputs: [
      { name: 'liquidity', type: 'uint128' },
      { name: 'feeGrowthInside0LastX128', type: 'uint256' },
      { name: 'feeGrowthInside1LastX128', type: 'uint256' },
    ],
  },
  {
    name: 'getSlot0',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'poolId', type: 'bytes32' }],
    outputs: [
      { name: 'sqrtPriceX96', type: 'uint160' },
      { name: 'tick', type: 'int24' },
      { name: 'protocolFee', type: 'uint24' },
      { name: 'lpFee', type: 'uint24' },
    ],
  },
  {
    name: 'getLiquidity',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'poolId', type: 'bytes32' }],
    outputs: [{ name: 'liquidity', type: 'uint128' }],
  },
  {
    name: 'getFeeGrowthGlobals',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'poolId', type: 'bytes32' }],
    outputs: [
      { name: 'feeGrowthGlobal0X128', type: 'uint256' },
      { name: 'feeGrowthGlobal1X128', type: 'uint256' },
    ],
  },
  {
    name: 'getFeeGrowthInside',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'poolId', type: 'bytes32' },
      { name: 'tickLower', type: 'int24' },
      { name: 'tickUpper', type: 'int24' },
    ],
    outputs: [
      { name: 'feeGrowthInside0X128', type: 'uint256' },
      { name: 'feeGrowthInside1X128', type: 'uint256' },
    ],
  },
] as const;

export class BlockchainService {
  private client: ReturnType<typeof createPublicClient>;
  private positionManagerAddress: Address;
  private stateViewAddress: Address;

  constructor(rpcUrl: string, positionManagerAddress: Address, stateViewAddress: Address) {
    this.client = createPublicClient({
      chain: mainnet,
      transport: http(rpcUrl),
    });

    this.positionManagerAddress = positionManagerAddress;
    this.stateViewAddress = stateViewAddress;
  }

  /**
   * Decode packed position info
   */
  private decodePositionInfo(value: bigint): {
    tickUpper: number;
    tickLower: number;
    hasSubscriber: boolean;
  } {
    const getTickUpper = (): number => {
      const raw = Number((value >> 32n) & 0xffffffn);
      return raw >= 0x800000 ? raw - 0x1000000 : raw;
    };

    const getTickLower = (): number => {
      const raw = Number((value >> 8n) & 0xffffffn);
      return raw >= 0x800000 ? raw - 0x1000000 : raw;
    };

    const hasSubscriber = (): boolean => {
      return (value & 0xffn) !== 0n;
    };

    return {
      tickUpper: getTickUpper(),
      tickLower: getTickLower(),
      hasSubscriber: hasSubscriber(),
    };
  }

  /**
   * Calculate pool ID from pool key (keccak256 hash of encoded pool key)
   */
  getPoolId(
    currency0: Address,
    currency1: Address,
    fee: number,
    tickSpacing: number,
    hooks: Address
  ): `0x${string}` {
    // Encode the pool key struct and hash it
    const encoded = encodeAbiParameters(
      [
        { name: 'currency0', type: 'address' },
        { name: 'currency1', type: 'address' },
        { name: 'fee', type: 'uint24' },
        { name: 'tickSpacing', type: 'int24' },
        { name: 'hooks', type: 'address' },
      ],
      [currency0, currency1, fee, tickSpacing, hooks]
    );
    return keccak256(encoded);
  }

  /**
   * Get full position details
   */
  async getPositionDetails(tokenId: bigint): Promise<PositionDetails> {
    try {
      // Get pool key and packed position info
      const [poolKey, infoValue] = await this.client.readContract({
        address: this.positionManagerAddress,
        abi: POSITION_MANAGER_ABI,
        functionName: 'getPoolAndPositionInfo',
        args: [tokenId],
      });

      // Get liquidity
      const liquidity = await this.client.readContract({
        address: this.positionManagerAddress,
        abi: POSITION_MANAGER_ABI,
        functionName: 'getPositionLiquidity',
        args: [tokenId],
      });

      // Decode packed position info
      const positionInfo = this.decodePositionInfo(infoValue);

      // Get owner (would need additional contract call or from events)
      const owner = '0x0000000000000000000000000000000000000000' as Address;

      return {
        tokenId,
        owner,
        poolKey: {
          currency0: poolKey.currency0,
          currency1: poolKey.currency1,
          fee: poolKey.fee,
          tickSpacing: poolKey.tickSpacing,
          hooks: poolKey.hooks,
        },
        tickLower: positionInfo.tickLower,
        tickUpper: positionInfo.tickUpper,
        liquidity,
        hasSubscriber: positionInfo.hasSubscriber,
      };
    } catch (error) {
      console.error(`Error fetching position details for token ${tokenId}:`, error);
      throw error;
    }
  }

  /**
   * Get pool state
   */
  async getPoolState(poolId: string): Promise<PoolState> {
    try {
      const poolIdBytes = poolId as `0x${string}`;

      // Get slot0 (price, tick, fees)
      const [sqrtPriceX96, tick, protocolFee, lpFee] = await this.client.readContract({
        address: this.stateViewAddress,
        abi: STATE_VIEW_ABI,
        functionName: 'getSlot0',
        args: [poolIdBytes],
      });

      // Get liquidity
      const liquidity = await this.client.readContract({
        address: this.stateViewAddress,
        abi: STATE_VIEW_ABI,
        functionName: 'getLiquidity',
        args: [poolIdBytes],
      });

      // Get fee growth globals
      const [feeGrowthGlobal0X128, feeGrowthGlobal1X128] = await this.client.readContract({
        address: this.stateViewAddress,
        abi: STATE_VIEW_ABI,
        functionName: 'getFeeGrowthGlobals',
        args: [poolIdBytes],
      });

      return {
        sqrtPriceX96: BigInt(sqrtPriceX96),
        tick,
        liquidity,
        protocolFee,
        lpFee,
        feeGrowthGlobal0X128,
        feeGrowthGlobal1X128,
      };
    } catch (error) {
      console.error(`Error fetching pool state for pool ${poolId}:`, error);
      throw error;
    }
  }

  /**
   * Get position info from pool state
   */
  async getPositionInfo(
    poolId: string,
    owner: Address,
    tickLower: number,
    tickUpper: number,
    salt: string = '0x0000000000000000000000000000000000000000000000000000000000000000'
  ): Promise<PositionInfo> {
    try {
      const poolIdBytes = poolId as `0x${string}`;
      const saltBytes = salt as `0x${string}`;

      const [liquidity, feeGrowthInside0LastX128, feeGrowthInside1LastX128] =
        await this.client.readContract({
          address: this.stateViewAddress,
          abi: STATE_VIEW_ABI,
          functionName: 'getPositionInfo',
          args: [poolIdBytes, owner, tickLower, tickUpper, saltBytes],
        });

      return {
        liquidity,
        feeGrowthInside0LastX128,
        feeGrowthInside1LastX128,
      };
    } catch (error) {
      console.error('Error fetching position info:', error);
      throw error;
    }
  }

  /**
   * Get fee growth inside for position range
   */
  async getFeeGrowthInside(
    poolId: string,
    tickLower: number,
    tickUpper: number
  ): Promise<{ feeGrowthInside0X128: bigint; feeGrowthInside1X128: bigint }> {
    try {
      const poolIdBytes = poolId as `0x${string}`;

      const [feeGrowthInside0X128, feeGrowthInside1X128] = await this.client.readContract({
        address: this.stateViewAddress,
        abi: STATE_VIEW_ABI,
        functionName: 'getFeeGrowthInside',
        args: [poolIdBytes, tickLower, tickUpper],
      });

      return {
        feeGrowthInside0X128,
        feeGrowthInside1X128,
      };
    } catch (error) {
      console.error('Error fetching fee growth inside:', error);
      throw error;
    }
  }
}
