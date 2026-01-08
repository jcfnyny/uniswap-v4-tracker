import { Link } from 'react-router-dom';
import type { Position } from '../types';

interface PositionCardProps {
  position: Position;
}

export function PositionCard({ position }: PositionCardProps) {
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

  const metrics = position.metrics;
  const snapshot = position.latestSnapshot;

  return (
    <Link
      to={`/position/${position.token_id}`}
      className="block bg-white rounded-lg border border-gray-200 p-4 hover:border-gray-300 hover:shadow-sm transition-all"
    >
      <div className="flex justify-between items-start mb-3">
        <div>
          <p className="text-sm font-medium text-gray-500">Position #{position.token_id}</p>
          <p className="text-xs text-gray-400 mt-1">
            {shortenAddress(position.currency0)} / {shortenAddress(position.currency1)}
          </p>
        </div>
        {snapshot && (
          <span
            className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
              snapshot.inRange
                ? 'bg-green-100 text-green-700'
                : 'bg-yellow-100 text-yellow-700'
            }`}
          >
            {snapshot.inRange ? 'In Range' : 'Out of Range'}
          </span>
        )}
      </div>

      {metrics ? (
        <div className="space-y-2">
          <div className="flex justify-between">
            <span className="text-sm text-gray-500">Value</span>
            <span className="text-sm font-medium">{formatUSD(metrics.currentValueUSD)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-sm text-gray-500">Fees Earned</span>
            <span className="text-sm font-medium text-green-600">
              {formatUSD(metrics.totalFeesEarnedUSD)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-sm text-gray-500">P&L</span>
            <span
              className={`text-sm font-medium ${
                metrics.unrealizedPnLUSD >= 0 ? 'text-green-600' : 'text-red-600'
              }`}
            >
              {formatUSD(metrics.unrealizedPnLUSD)} ({formatPercent(metrics.unrealizedPnLPercent)})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-sm text-gray-500">APR</span>
            <span className="text-sm font-medium">{metrics.apr.toFixed(2)}%</span>
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-400">No metrics available</p>
      )}
    </Link>
  );
}

export default PositionCard;
