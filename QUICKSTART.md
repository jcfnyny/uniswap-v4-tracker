# Quick Start Guide

## 🚀 5-Minute Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
```

Edit `.env` and add:
- Your RPC URL (from Infura/Alchemy)
- Your Graph API key (from thegraph.com/studio)
- Your wallet address

### 3. Discover Your Positions
```bash
npm run dev discover
```

### 4. Track Positions
```bash
npm run dev track-all
```

### 5. View Summary
```bash
npm run dev summary
```

## 📊 What Gets Tracked

For each position:
- ✅ Current liquidity and token amounts
- ✅ Unclaimed fees (real-time)
- ✅ USD value using live prices
- ✅ In-range / out-of-range status
- ✅ Daily P&L calculations
- ✅ APR based on fees earned
- ✅ Historical snapshots

## ⏰ Automated Tracking

Run the scheduler for continuous monitoring:
```bash
npm run track
```

This tracks positions every hour and generates daily reports.

## 🔍 Common Commands

```bash
# Discover positions
npm run dev discover

# Track specific position
npm run dev track 12345

# Track all positions
npm run dev track-all

# View position summary
npm run dev summary 12345

# View portfolio summary
npm run dev summary

# Calculate daily P&L
npm run dev pnl 12345

# Run automated tracker
npm run track
```

## 📁 Data Storage

All data is stored in SQLite database at:
```
./data/positions.db
```

You can query this database with any SQLite tool:
```bash
sqlite3 ./data/positions.db
```

Example queries:
```sql
-- View all positions
SELECT * FROM positions;

-- View latest snapshots
SELECT * FROM snapshots ORDER BY timestamp DESC LIMIT 10;

-- View daily P&L
SELECT * FROM daily_pnl ORDER BY date DESC;
```

## 🛠️ Configuration

Edit `.env` to customize:

```bash
# Update frequency (minutes)
TRACK_INTERVAL_MINUTES=60

# Enable/disable daily snapshots
ENABLE_DAILY_SNAPSHOTS=true

# Database location
DB_PATH=./data/positions.db

# Chain selection
CHAIN=mainnet
```

## 📈 Understanding the Output

### Position Summary Example:
```
Position 12345 Summary
Current Value: $5,234.56      ← Total position value
Initial Value: $5,000.00      ← Value when first tracked
Total Fees Earned: $123.45    ← All fees earned
Unrealized P&L: +$357.01      ← Current profit/loss
Days Active: 30               ← Days being tracked
Average Daily Fees: $4.12     ← Mean daily fee income
APR: 30.15%                   ← Annualized return
```

### Daily P&L Example:
```
2026-01-03: +$45.67 (+0.89%)
  Start Value: $5,120.34
  End Value: $5,165.01
  Fees Earned: $12.34        ← Fees earned today
  Price Change: +$33.33      ← Change from token prices
  Total P&L: +$45.67         ← Combined P&L
```

## 🎯 Next Steps

1. ✅ Get API keys and configure `.env`
2. ✅ Run `npm install`
3. ✅ Discover positions with `npm run dev discover`
4. ✅ Track positions with `npm run dev track-all`
5. ✅ View summary with `npm run dev summary`
6. ✅ Set up automated tracking with `npm run track`

## ❓ Troubleshooting

**No positions found?**
- Verify your wallet address
- Check you have V4 positions on the selected chain
- Ensure Graph API key is valid

**Price fetch errors?**
- Free CoinGecko tier has rate limits
- Add COINGECKO_API_KEY for better limits
- Prices will use cached values

**RPC errors?**
- Check RPC_URL is correct
- Verify you haven't hit rate limits
- Try a different RPC provider

## 📚 More Information

- Full README: `README.md`
- Example usage: `src/example.ts`
- API documentation: See inline comments in source files

---

Happy tracking! 🦄
