# Uniswap V4 Position Tracker

A comprehensive position tracker for Uniswap V4 liquidity positions with automatic fee calculations, P&L tracking, and daily snapshots.

## Features

- 🔍 **Auto-discovery** - Automatically finds all Uniswap V4 positions for your wallet
- 💰 **Fee Calculation** - Accurately calculates unclaimed fees using V4's fee growth accumulators
- 📊 **Daily P&L Tracking** - Tracks profit/loss with detailed breakdowns
- 📈 **APR Calculation** - Calculates annual percentage returns based on fees earned
- 💾 **SQLite Storage** - Persistent storage of position snapshots and historical data
- ⏰ **Automated Tracking** - Scheduled position updates at configurable intervals
- 🎯 **Range Monitoring** - Tracks whether positions are in-range or out-of-range
- 💵 **USD Valuation** - Real-time USD values using CoinGecko price feeds

## Architecture

### Components

1. **Blockchain Service** - Reads on-chain position data from Uniswap V4 contracts
2. **Subgraph Service** - Queries The Graph for position discovery and historical data
3. **Price Service** - Fetches token prices from CoinGecko
4. **Database Service** - Manages SQLite database for position snapshots and P&L
5. **Position Tracker** - Main orchestration service

### Data Flow

```
Wallet Address → Subgraph (Position Discovery)
                       ↓
              Position Token IDs
                       ↓
           Blockchain Service (On-chain Data)
                       ↓
     Position Details + Pool State + Fees
                       ↓
           Price Service (USD Valuation)
                       ↓
          Database (Snapshots & P&L)
```

## Setup

### Prerequisites

- Node.js v18+ 
- npm or yarn
- Ethereum RPC endpoint (Infura, Alchemy, or your own node)
- The Graph API key (get from [The Graph Studio](https://thegraph.com/studio/))

### Installation

1. Clone the repository:
```bash
git clone <your-repo>
cd uniswap-v4-tracker
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file from template:
```bash
cp .env.example .env
```

4. Configure your `.env` file:
```bash
# RPC Configuration
RPC_URL=https://mainnet.infura.io/v3/YOUR_INFURA_KEY

# The Graph API Key
GRAPH_API_KEY=YOUR_GRAPH_API_KEY

# Wallet Address to Track
WALLET_ADDRESS=0xYourWalletAddressHere

# Position Manager Contract (Mainnet default provided)
POSITION_MANAGER_ADDRESS=0x000000000004444c5dc75cb358380d2e3de08a90

# Optional: CoinGecko Pro API for better rate limits
COINGECKO_API_KEY=your_coingecko_key
```

### Getting API Keys

#### The Graph API Key
1. Go to [The Graph Studio](https://thegraph.com/studio/)
2. Create an account or sign in
3. Create a new API key in your dashboard
4. Copy the API key to your `.env` file

#### RPC Provider (Choose one)
- **Infura**: https://infura.io/ → Get API key → Use: `https://mainnet.infura.io/v3/YOUR_KEY`
- **Alchemy**: https://www.alchemy.com/ → Get API key → Use: `https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY`

## Usage

### Build the Project

```bash
npm run build
```

### CLI Commands

#### 1. Discover Positions
Find all Uniswap V4 positions for your wallet:
```bash
npm run dev discover
```

#### 2. Track a Specific Position
Track and snapshot a specific position by token ID:
```bash
npm run dev track 12345
```

#### 3. Track All Positions
Track all discovered positions:
```bash
npm run dev track-all
```

#### 4. View Position Summary
View detailed metrics for a position:
```bash
npm run dev summary 12345
```

Or view summary for all positions:
```bash
npm run dev summary
```

#### 5. Calculate Daily P&L
Calculate profit/loss for today:
```bash
npm run dev pnl 12345
```

### Automated Tracking

Run the continuous tracker with scheduled updates:
```bash
npm run track
```

This will:
- Discover all positions on startup
- Track positions every hour (configurable via `TRACK_INTERVAL_MINUTES`)
- Calculate daily P&L automatically
- Generate daily summary reports at midnight
- Keep running until you press Ctrl+C

## Position Metrics

The tracker calculates the following metrics:

### Current Snapshot
- **Liquidity**: Amount of liquidity in the position
- **Token Amounts**: Current amount of token0 and token1
- **Unclaimed Fees**: Fees earned but not yet collected
- **USD Value**: Total position value in USD
- **In Range**: Whether position is currently earning fees
- **Current Tick**: Pool's current price tick

### Historical Metrics
- **Initial Value**: Position value when first tracked
- **Current Value**: Latest position value
- **Total Fees Earned**: All fees earned over lifetime
- **Unrealized P&L**: Current profit/loss (including fees)
- **Days Active**: Number of days position has been tracked
- **Average Daily Fees**: Mean daily fee income
- **APR**: Annualized percentage return based on fees

### Daily P&L Breakdown
- **Start Value**: Position value at start of day
- **End Value**: Position value at end of day
- **Fees Earned**: Fees earned during the day
- **Price Change**: P&L from token price movements
- **Total P&L**: Combined fees + price change
- **Percentage Change**: Daily return percentage

## Database Schema

The tracker uses SQLite with three main tables:

### Positions Table
Stores basic position information:
- Token ID, owner, pool details
- Tick range (lower/upper)
- Creation and update timestamps

### Snapshots Table
Historical position snapshots:
- Timestamp, liquidity, token amounts
- Unclaimed fees, token prices
- Total USD value, current tick
- In-range status

### Daily P&L Table
Daily profit/loss records:
- Date, start/end values
- Fees earned, price changes
- Total P&L and percentage

## Fee Calculation

Uniswap V4 uses a sophisticated fee accumulator system. The tracker calculates unclaimed fees using:

```typescript
unclaimedFees = ((feeGrowthCurrent - feeGrowthLast) * liquidity) / Q128
```

Where:
- `feeGrowthCurrent`: Current cumulative fees per unit liquidity in the position's range
- `feeGrowthLast`: Fee growth when position was last modified
- `liquidity`: Position's liquidity amount
- `Q128`: Fixed-point constant (2^128)

## Token Amount Calculations

Position token amounts depend on the current price relative to the position's range:

- **Below Range**: 100% token0, 0% token1
- **In Range**: Mix of token0 and token1
- **Above Range**: 0% token0, 100% token1

The tracker uses the sqrtPriceX96 and tick values to calculate exact amounts.

## Price Feeds

Token prices are fetched from CoinGecko with:
- 1-minute caching to avoid rate limits
- Support for major tokens (WETH, USDC, USDT, DAI, WBTC)
- Fallback to contract address lookup for other tokens
- Optional Pro API support for higher rate limits

## Configuration Options

All settings in `.env`:

```bash
# Tracking frequency (in minutes)
TRACK_INTERVAL_MINUTES=60

# Enable daily P&L snapshots
ENABLE_DAILY_SNAPSHOTS=true

# Database file location
DB_PATH=./data/positions.db

# Chain selection
CHAIN=mainnet  # Options: mainnet, sepolia, unichain
```

## Example Output

```
=== All Positions Summary ===

Position 12345:
  Value: $5,234.56
  Fees: $123.45
  P&L: +$456.78 (+9.56%)
  APR: 24.32%

Position 67890:
  Value: $3,456.78
  Fees: $89.12
  P&L: -$45.67 (-1.30%)
  APR: 18.45%

Portfolio Totals:
  Total Value: $8,691.34
  Total Fees Earned: $212.57
  Total Unrealized P&L: +$411.11
```

## Troubleshooting

### Common Issues

**1. "Error fetching positions from subgraph"**
- Check your GRAPH_API_KEY is valid
- Verify your wallet address is correct
- Ensure you have positions on the selected chain

**2. "Error fetching position details"**
- Verify RPC_URL is working
- Check Position Manager address is correct for your chain
- Ensure sufficient RPC rate limits

**3. "Price fetch failed"**
- CoinGecko free tier has rate limits
- Consider using COINGECKO_API_KEY for Pro tier
- Prices will use cached values as fallback

**4. "Database locked"**
- Only run one instance of the tracker at a time
- Check file permissions on DB_PATH directory

### Debug Mode

Enable detailed logging:
```bash
DEBUG=* npm run track
```

## Advanced Usage

### Custom Hooks Support

The tracker works with any Uniswap V4 pool, including those with custom hooks:
- Dynamic fees
- Limit orders
- TWAMM (Time-Weighted Average Market Maker)
- Custom oracle hooks

### Multi-Chain Support

To track positions on different chains, update `.env`:

```bash
CHAIN=unichain
RPC_URL=https://unichain-rpc-endpoint
```

Supported chains:
- `mainnet` - Ethereum Mainnet
- `sepolia` - Sepolia Testnet
- `unichain` - Uniswap's L2

## API Reference

See inline documentation in source files for detailed API documentation.

## Contributing

Contributions are welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Submit a pull request

## License

MIT License - feel free to use and modify

## Resources

- [Uniswap V4 Documentation](https://docs.uniswap.org/contracts/v4/overview)
- [The Graph Documentation](https://thegraph.com/docs/)
- [Uniswap V4 Whitepaper](https://app.uniswap.org/whitepaper-v4.pdf)

## Support

For issues and questions:
- GitHub Issues: [Create an issue](https://github.com/yourrepo/issues)
- Discord: [Uniswap Discord](https://discord.gg/uniswap)

---

Built with ❤️ for the Uniswap community
