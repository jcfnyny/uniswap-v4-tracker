import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPosition, getSnapshots, getPnL, trackPosition } from '../api/client';
import SnapshotHistory from '../components/SnapshotHistory';

function PositionDetail() {
  const { tokenId } = useParams<{ tokenId: string }>();
  const queryClient = useQueryClient();

  const { data: position, isLoading: positionLoading } = useQuery({
    queryKey: ['position', tokenId],
    queryFn: () => getPosition(tokenId!),
    enabled: !!tokenId,
  });

  const { data: snapshots } = useQuery({
    queryKey: ['snapshots', tokenId],
    queryFn: () => getSnapshots(tokenId!, 50),
    enabled: !!tokenId,
  });

  const { data: pnlData } = useQuery({
    queryKey: ['pnl', tokenId],
    queryFn: () => getPnL(tokenId!, 30),
    enabled: !!tokenId,
  });

  const trackMutation = useMutation({
    mutationFn: () => trackPosition(tokenId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['position', tokenId] });
      queryClient.invalidateQueries({ queryKey: ['snapshots', tokenId] });
    },
  });

  const formatUSD = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  const formatPercent = (value: number) => {
    return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  const shortenAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  if (positionLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading position...</div>
      </div>
    );
  }

  if (!position) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-700">Position not found</p>
      </div>
    );
  }

  const metrics = position.metrics;
  const snapshot = position.latestSnapshot;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link
            to="/"
            className="text-gray-500 hover:text-gray-700"
          >
            &larr; Back
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">
            Position #{tokenId}
          </h1>
          {snapshot && (
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                snapshot.inRange
                  ? 'bg-green-100 text-green-700'
                  : 'bg-yellow-100 text-yellow-700'
              }`}
            >
              {snapshot.inRange ? 'In Range' : 'Out of Range'}
            </span>
          )}
        </div>
        <button
          onClick={() => trackMutation.mutate()}
          disabled={trackMutation.isPending}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {trackMutation.isPending ? 'Tracking...' : 'Track Now'}
        </button>
      </div>

      {/* Position Info */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Position Info</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-sm text-gray-500">Token 0</p>
            <p className="text-sm font-medium">{shortenAddress(position.currency0)}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Token 1</p>
            <p className="text-sm font-medium">{shortenAddress(position.currency1)}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Fee Tier</p>
            <p className="text-sm font-medium">{position.fee / 10000}%</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Tick Range</p>
            <p className="text-sm font-medium">{position.tick_lower} to {position.tick_upper}</p>
          </div>
        </div>
      </div>

      {/* Metrics */}
      {metrics && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Metrics</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <p className="text-sm text-gray-500">Current Value</p>
              <p className="text-xl font-semibold">{formatUSD(metrics.currentValueUSD)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Total Fees Earned</p>
              <p className="text-xl font-semibold text-green-600">{formatUSD(metrics.totalFeesEarnedUSD)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Unrealized P&L</p>
              <p className={`text-xl font-semibold ${metrics.unrealizedPnLUSD >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatUSD(metrics.unrealizedPnLUSD)}
                <span className="text-sm ml-1">({formatPercent(metrics.unrealizedPnLPercent)})</span>
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">APR</p>
              <p className="text-xl font-semibold">{metrics.apr.toFixed(2)}%</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Days Active</p>
              <p className="text-xl font-semibold">{metrics.daysActive}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Avg Daily Fees</p>
              <p className="text-xl font-semibold">{formatUSD(metrics.averageDailyFees)}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Initial Value</p>
              <p className="text-xl font-semibold">{formatUSD(metrics.initialValueUSD)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Daily P&L */}
      {pnlData && pnlData.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Daily P&L (Last 30 Days)</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Start</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">End</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Fees</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Price Change</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total P&L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {pnlData.map((pnl) => (
                  <tr key={pnl.date} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-900">{pnl.date}</td>
                    <td className="px-4 py-3 text-sm text-right text-gray-500">{formatUSD(pnl.startValueUSD)}</td>
                    <td className="px-4 py-3 text-sm text-right text-gray-500">{formatUSD(pnl.endValueUSD)}</td>
                    <td className="px-4 py-3 text-sm text-right text-green-600">{formatUSD(pnl.feesEarnedUSD)}</td>
                    <td className={`px-4 py-3 text-sm text-right ${pnl.priceChangeUSD >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {formatUSD(pnl.priceChangeUSD)}
                    </td>
                    <td className={`px-4 py-3 text-sm text-right font-medium ${pnl.totalPnLUSD >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {formatUSD(pnl.totalPnLUSD)} ({formatPercent(pnl.percentageChange)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Snapshot History */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Snapshot History</h2>
        <SnapshotHistory snapshots={snapshots || []} />
      </div>
    </div>
  );
}

export default PositionDetail;
