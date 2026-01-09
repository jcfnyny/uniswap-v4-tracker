import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPosition, getSnapshots, trackPosition, getLivePositionData } from '../api/client';

// Token decimals mapping
const TOKEN_DECIMALS: Record<string, number> = {
  '0x0000000000000000000000000000000000000000': 18, // ETH
  '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599': 8, // WBTC
};

function getDecimals(address: string): number {
  return TOKEN_DECIMALS[address.toLowerCase()] || 18;
}

// Calculate price from sqrtPriceX96
function sqrtPriceX96ToPrice(sqrtPriceX96: string, token0Decimals: number, token1Decimals: number): number {
  const sqrtPrice = BigInt(sqrtPriceX96);
  const Q96 = BigInt(2) ** BigInt(96);
  // price = (sqrtPriceX96 / 2^96)^2 * 10^(token0Decimals - token1Decimals)
  const priceNumerator = sqrtPrice * sqrtPrice;
  const priceDenominator = Q96 * Q96;
  const decimalAdjustment = 10 ** (token0Decimals - token1Decimals);
  return (Number(priceNumerator) / Number(priceDenominator)) * decimalAdjustment;
}

// Calculate price from tick
function tickToPrice(tick: number, token0Decimals: number, token1Decimals: number): number {
  const price = Math.pow(1.0001, tick);
  const decimalAdjustment = Math.pow(10, token0Decimals - token1Decimals);
  return price * decimalAdjustment;
}

function PositionDetail() {
  const { tokenId } = useParams<{ tokenId: string }>();
  const queryClient = useQueryClient();

  const { data: position, isLoading: positionLoading } = useQuery({
    queryKey: ['position', tokenId],
    queryFn: () => getPosition(tokenId!),
    enabled: !!tokenId,
  });

  const { data: liveData, isLoading: liveLoading, error: liveError } = useQuery({
    queryKey: ['livePosition', tokenId],
    queryFn: () => getLivePositionData(tokenId!),
    enabled: !!tokenId,
    refetchInterval: 30000, // Refresh every 30 seconds
    retry: 1,
  });

  const { data: snapshots } = useQuery({
    queryKey: ['snapshots', tokenId],
    queryFn: () => getSnapshots(tokenId!, 50),
    enabled: !!tokenId,
  });

  const trackMutation = useMutation({
    mutationFn: () => trackPosition(tokenId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['position', tokenId] });
      queryClient.invalidateQueries({ queryKey: ['snapshots', tokenId] });
      queryClient.invalidateQueries({ queryKey: ['livePosition', tokenId] });
    },
  });

  const formatAmount = (amount: string | number, decimals: number = 8) => {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    if (isNaN(num)) return '0.00000000';
    return num.toFixed(decimals);
  };

  const formatUSD = (value: number) => {
    return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const shortenAddress = (address: string) => {
    if (address === '0x0000000000000000000000000000000000000000') return 'ETH';
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const getTokenSymbol = (address: string) => {
    if (address === '0x0000000000000000000000000000000000000000') return 'ETH';
    if (address.toLowerCase() === '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599') return 'WBTC';
    return shortenAddress(address);
  };

  if (positionLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-400">Loading position...</div>
      </div>
    );
  }

  if (!position) {
    return (
      <div className="bg-red-900/20 border border-red-800 rounded-lg p-4">
        <p className="text-red-400">Position not found</p>
      </div>
    );
  }

  const snapshot = position.latestSnapshot;
  const metrics = position.metrics;
  const token0Symbol = getTokenSymbol(position.currency0);
  const token1Symbol = getTokenSymbol(position.currency1);
  const token0Decimals = getDecimals(position.currency0);
  const token1Decimals = getDecimals(position.currency1);

  // Calculate real data from live blockchain data
  let data = {
    totalFeesToken0: 0,
    totalFeesToken1: 0,
    totalFeesToken0USD: 0,
    totalFeesToken1USD: 0,
    totalFeesUSD: 0,
    uncollectedFeesToken0: 0,
    uncollectedFeesToken1: 0,
    uncollectedFeesToken0USD: 0,
    uncollectedFeesToken1USD: 0,
    avgDailyFeesToken0: 0,
    avgDailyFeesToken1: 0,
    avgDailyFeesToken0USD: 0,
    avgDailyFeesToken1USD: 0,
    collectedFeesToken0: 0,
    collectedFeesToken1: 0,
    collectedFeesToken0USD: 0,
    collectedFeesToken1USD: 0,
    reinvestedFeesToken0: 0,
    reinvestedFeesToken1: 0,
    minPrice: 0,
    maxPrice: 0,
    currentPrice: 0,
    gasCostsETH: 0,
    gasCostsUSD: 0,
    currentAssetsToken0: 0,
    currentAssetsToken1: 0,
    currentAssetsToken0USD: 0,
    currentAssetsToken1USD: 0,
    investedAssetsToken0: 0,
    investedAssetsToken1: 0,
    investedAssetsToken0USD: 0,
    investedAssetsToken1USD: 0,
    diffsToken0: 0,
    diffsToken1: 0,
    diffsToken0USD: 0,
    diffsToken1USD: 0,
    withdrawnToken0: 0,
    withdrawnToken1: 0,
    withdrawnToken0USD: 0,
    withdrawnToken1USD: 0,
    inRange: false,
    currentTick: 0,
    tickLower: position.tick_lower,
    tickUpper: position.tick_upper,
    token0PriceUSD: 0,
    token1PriceUSD: 0,
  };

  if (liveData) {
    const token0Amount = Number(BigInt(liveData.token0Amount)) / Math.pow(10, token0Decimals);
    const token1Amount = Number(BigInt(liveData.token1Amount)) / Math.pow(10, token1Decimals);
    const uncollectedFees0 = Number(BigInt(liveData.unclaimedFees0)) / Math.pow(10, token0Decimals);
    const uncollectedFees1 = Number(BigInt(liveData.unclaimedFees1)) / Math.pow(10, token1Decimals);

    const currentPrice = sqrtPriceX96ToPrice(liveData.sqrtPriceX96, token0Decimals, token1Decimals);
    const minPrice = tickToPrice(liveData.tickLower, token0Decimals, token1Decimals);
    const maxPrice = tickToPrice(liveData.tickUpper, token0Decimals, token1Decimals);

    data = {
      ...data,
      currentAssetsToken0: token0Amount,
      currentAssetsToken1: token1Amount,
      currentAssetsToken0USD: token0Amount * liveData.token0PriceUSD,
      currentAssetsToken1USD: token1Amount * liveData.token1PriceUSD,
      uncollectedFeesToken0: uncollectedFees0,
      uncollectedFeesToken1: uncollectedFees1,
      uncollectedFeesToken0USD: uncollectedFees0 * liveData.token0PriceUSD,
      uncollectedFeesToken1USD: uncollectedFees1 * liveData.token1PriceUSD,
      totalFeesToken0: uncollectedFees0, // Only uncollected for now
      totalFeesToken1: uncollectedFees1,
      totalFeesToken0USD: uncollectedFees0 * liveData.token0PriceUSD,
      totalFeesToken1USD: uncollectedFees1 * liveData.token1PriceUSD,
      totalFeesUSD: uncollectedFees0 * liveData.token0PriceUSD + uncollectedFees1 * liveData.token1PriceUSD,
      currentPrice,
      minPrice,
      maxPrice,
      inRange: liveData.inRange,
      currentTick: liveData.currentTick,
      tickLower: liveData.tickLower,
      tickUpper: liveData.tickUpper,
      token0PriceUSD: liveData.token0PriceUSD,
      token1PriceUSD: liveData.token1PriceUSD,
    };
  } else if (snapshot) {
    // Fallback to snapshot data if live data fails
    data = {
      ...data,
      currentAssetsToken0: parseFloat(snapshot.token0Amount) / Math.pow(10, token0Decimals),
      currentAssetsToken1: parseFloat(snapshot.token1Amount) / Math.pow(10, token1Decimals),
      uncollectedFeesToken0: parseFloat(snapshot.unclaimedFees0) / Math.pow(10, token0Decimals),
      uncollectedFeesToken1: parseFloat(snapshot.unclaimedFees1) / Math.pow(10, token1Decimals),
      inRange: snapshot.inRange,
      currentTick: snapshot.tick,
    };
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white px-6 py-4">
        <div className="flex items-center justify-between max-w-6xl mx-auto">
          <div className="flex items-center space-x-4">
            <Link to="/" className="text-gray-500 hover:text-gray-700">
              &larr; Back
            </Link>
            <h1 className="text-xl font-semibold text-gray-900">
              Position #{tokenId}
            </h1>
            <span className="text-gray-500">
              {token0Symbol}/{token1Symbol}
            </span>
            {data.inRange ? (
              <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded">In Range</span>
            ) : (
              <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded">Out of Range</span>
            )}
          </div>
          <div className="flex items-center space-x-4">
            {liveLoading && <span className="text-gray-400 text-sm">Fetching live data...</span>}
            {liveError && <span className="text-orange-500 text-sm">Using cached data</span>}
            <button
              onClick={() => trackMutation.mutate()}
              disabled={trackMutation.isPending}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-medium disabled:opacity-50"
            >
              {trackMutation.isPending ? 'Tracking...' : 'Track Now'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">

        {/* Current Value Summary */}
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="text-gray-500 text-sm mb-4">current position value</h3>
          <div className="grid grid-cols-3 gap-8">
            <div>
              <p className="text-2xl font-mono text-gray-900">
                {formatUSD(data.currentAssetsToken0USD + data.currentAssetsToken1USD)}
              </p>
              <p className="text-gray-500 text-sm">Total Value USD</p>
            </div>
            <div>
              <p className="text-lg font-mono text-gray-700">{formatAmount(data.currentAssetsToken0)} {token0Symbol}</p>
              <p className="text-gray-400 text-sm">{formatUSD(data.currentAssetsToken0USD)}</p>
            </div>
            <div>
              <p className="text-lg font-mono text-gray-700">{formatAmount(data.currentAssetsToken1)} {token1Symbol}</p>
              <p className="text-gray-400 text-sm">{formatUSD(data.currentAssetsToken1USD)}</p>
            </div>
          </div>
        </div>

        {/* Uncollected Fees Row */}
        <div className="grid grid-cols-2 gap-8">
          <div>
            <h3 className="text-gray-500 text-sm mb-2">uncollected fees</h3>
            <div className="space-y-1">
              <p>
                <span className={`font-mono ${data.uncollectedFeesToken0 > 0 ? 'text-green-600' : 'text-gray-700'}`}>
                  {formatAmount(data.uncollectedFeesToken0)}
                </span>
                <span className="text-gray-600 ml-2">{token0Symbol}</span>
                <span className="text-gray-400 ml-2">({formatUSD(data.uncollectedFeesToken0USD)})</span>
              </p>
              <p>
                <span className={`font-mono ${data.uncollectedFeesToken1 > 0 ? 'text-green-600' : 'text-gray-700'}`}>
                  {formatAmount(data.uncollectedFeesToken1)}
                </span>
                <span className="text-gray-600 ml-2">{token1Symbol}</span>
                <span className="text-gray-400 ml-2">({formatUSD(data.uncollectedFeesToken1USD)})</span>
              </p>
            </div>
          </div>
          <div>
            <h3 className="text-gray-500 text-sm mb-2">total uncollected fees USD</h3>
            <p>
              <span className={`font-mono text-lg ${data.totalFeesUSD > 0 ? 'text-green-600' : 'text-gray-700'}`}>
                {formatUSD(data.uncollectedFeesToken0USD + data.uncollectedFeesToken1USD)}
              </span>
            </p>
          </div>
        </div>

        {/* Limit Prices / Current Prices Row */}
        <div className="grid grid-cols-2 gap-8">
          <div>
            <h3 className="text-gray-500 text-sm mb-2">limit prices ({token1Symbol}/{token0Symbol})</h3>
            <div className="space-y-1">
              <p>
                <span className="text-gray-500">MIN</span>
                <span className="text-gray-700 font-mono ml-2">{formatAmount(data.minPrice)}</span>
              </p>
              <p>
                <span className="text-gray-500">MAX</span>
                <span className="text-gray-700 font-mono ml-2">{formatAmount(data.maxPrice)}</span>
              </p>
            </div>
          </div>
          <div>
            <h3 className="text-gray-500 text-sm mb-2">current price</h3>
            <p>
              <span className={`font-mono ${data.inRange ? 'text-green-600' : 'text-orange-600'}`}>
                {formatAmount(data.currentPrice)}
              </span>
              <span className="text-gray-600 ml-2">{token1Symbol}/{token0Symbol}</span>
            </p>
            <p className="text-gray-400 text-sm mt-1">
              Tick: {data.currentTick} (Range: {data.tickLower} to {data.tickUpper})
            </p>
          </div>
        </div>

        {/* Token Prices */}
        <div className="grid grid-cols-2 gap-8">
          <div>
            <h3 className="text-gray-500 text-sm mb-2">{token0Symbol} price</h3>
            <p className="text-gray-700 font-mono">{formatUSD(data.token0PriceUSD)}</p>
          </div>
          <div>
            <h3 className="text-gray-500 text-sm mb-2">{token1Symbol} price</h3>
            <p className="text-gray-700 font-mono">{formatUSD(data.token1PriceUSD)}</p>
          </div>
        </div>

        {/* Position Info */}
        <div className="border-t border-gray-200 pt-6 mt-8">
          <h3 className="text-gray-500 text-sm mb-4">position info</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-gray-500">Fee Tier</span>
              <p className="text-gray-700">{position.fee / 10000}%</p>
            </div>
            <div>
              <span className="text-gray-500">Tick Spacing</span>
              <p className="text-gray-700">{position.tick_spacing}</p>
            </div>
            <div>
              <span className="text-gray-500">Tick Lower</span>
              <p className="text-gray-700">{data.tickLower}</p>
            </div>
            <div>
              <span className="text-gray-500">Tick Upper</span>
              <p className="text-gray-700">{data.tickUpper}</p>
            </div>
          </div>
        </div>

        {/* Snapshot History */}
        {snapshots && snapshots.length > 0 && (
          <div className="border-t border-gray-200 pt-6 mt-8">
            <h3 className="text-gray-500 text-sm mb-4">recent snapshots</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-gray-500 border-b border-gray-200">
                    <th className="text-left py-2">Time</th>
                    <th className="text-right py-2">{token0Symbol}</th>
                    <th className="text-right py-2">{token1Symbol}</th>
                    <th className="text-right py-2">Value USD</th>
                    <th className="text-center py-2">In Range</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshots.slice(0, 10).map((snap, i) => (
                    <tr key={i} className="border-b border-gray-100">
                      <td className="py-2 text-gray-600">
                        {new Date(snap.timestamp * 1000).toLocaleString()}
                      </td>
                      <td className="py-2 text-right font-mono text-gray-700">
                        {formatAmount(Number(snap.token0Amount) / Math.pow(10, token0Decimals))}
                      </td>
                      <td className="py-2 text-right font-mono text-gray-700">
                        {formatAmount(Number(snap.token1Amount) / Math.pow(10, token1Decimals))}
                      </td>
                      <td className="py-2 text-right font-mono text-gray-700">
                        {formatUSD(snap.totalValueUSD)}
                      </td>
                      <td className="py-2 text-center">
                        {snap.inRange ? (
                          <span className="text-green-600">Yes</span>
                        ) : (
                          <span className="text-red-600">No</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default PositionDetail;
