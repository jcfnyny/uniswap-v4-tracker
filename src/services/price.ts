import axios from 'axios';
import { Address } from 'viem';
import { TokenPrice } from '../types';

export class PriceService {
  private coingeckoApiKey?: string;
  private cache: Map<string, { price: number; timestamp: number }> = new Map();
  private cacheTimeout = 60000; // 1 minute cache

  constructor(coingeckoApiKey?: string) {
    this.coingeckoApiKey = coingeckoApiKey;
  }

  /**
   * Get token price in USD
   */
  async getTokenPrice(tokenAddress: Address): Promise<TokenPrice> {
    const cacheKey = tokenAddress.toLowerCase();
    const cached = this.cache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return {
        token: tokenAddress,
        priceUSD: cached.price,
        timestamp: cached.timestamp,
      };
    }

    try {
      const price = await this.fetchPriceFromCoinGecko(tokenAddress);
      const timestamp = Date.now();

      this.cache.set(cacheKey, { price, timestamp });

      return {
        token: tokenAddress,
        priceUSD: price,
        timestamp,
      };
    } catch (error) {
      console.error(`Error fetching price for token ${tokenAddress}:`, error);
      // Return cached price if available, otherwise 0
      return {
        token: tokenAddress,
        priceUSD: cached?.price || 0,
        timestamp: cached?.timestamp || Date.now(),
      };
    }
  }

  /**
   * Get multiple token prices
   */
  async getMultipleTokenPrices(tokenAddresses: Address[]): Promise<Map<Address, number>> {
    const prices = new Map<Address, number>();

    await Promise.all(
      tokenAddresses.map(async (address) => {
        const tokenPrice = await this.getTokenPrice(address);
        prices.set(address, tokenPrice.priceUSD);
      })
    );

    return prices;
  }

  /**
   * Fetch price from CoinGecko
   */
  private async fetchPriceFromCoinGecko(tokenAddress: Address): Promise<number> {
    // CoinGecko API endpoint
    const baseUrl = this.coingeckoApiKey
      ? 'https://pro-api.coingecko.com/api/v3'
      : 'https://api.coingecko.com/api/v3';

    const headers = this.coingeckoApiKey
      ? { 'x-cg-pro-api-key': this.coingeckoApiKey }
      : {};

    // Map common tokens to their CoinGecko IDs
    const tokenMap: Record<string, string> = {
      '0x0000000000000000000000000000000000000000': 'ethereum', // Native ETH (zero address in Uniswap V4)
      '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2': 'ethereum', // WETH
      '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48': 'usd-coin', // USDC
      '0xdac17f958d2ee523a2206206994597c13d831ec7': 'tether', // USDT
      '0x6b175474e89094c44da98b954eedeac495271d0f': 'dai', // DAI
      '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599': 'wrapped-bitcoin', // WBTC
    };

    const tokenId = tokenMap[tokenAddress.toLowerCase()];

    if (tokenId) {
      // Fetch by known token ID
      const response = await axios.get(
        `${baseUrl}/simple/price`,
        {
          params: {
            ids: tokenId,
            vs_currencies: 'usd',
          },
          headers,
        }
      );

      return response.data[tokenId]?.usd || 0;
    } else {
      // Fetch by contract address
      const response = await axios.get(
        `${baseUrl}/simple/token_price/ethereum`,
        {
          params: {
            contract_addresses: tokenAddress,
            vs_currencies: 'usd',
          },
          headers,
        }
      );

      return response.data[tokenAddress.toLowerCase()]?.usd || 0;
    }
  }

  /**
   * Get ETH price (convenience method)
   */
  async getETHPrice(): Promise<number> {
    const wethAddress = '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2' as Address;
    const price = await this.getTokenPrice(wethAddress);
    return price.priceUSD;
  }

  /**
   * Clear price cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get cached prices (for debugging)
   */
  getCachedPrices(): Map<string, { price: number; timestamp: number }> {
    return this.cache;
  }
}
