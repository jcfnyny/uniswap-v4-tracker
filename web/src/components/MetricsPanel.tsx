interface MetricCardProps {
  label: string;
  value: string;
  subValue?: string;
  valueColor?: string;
}

function MetricCard({ label, value, subValue, valueColor = 'text-gray-900' }: MetricCardProps) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <p className="text-sm font-medium text-gray-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${valueColor}`}>{value}</p>
      {subValue && <p className="mt-1 text-sm text-gray-500">{subValue}</p>}
    </div>
  );
}

interface MetricsPanelProps {
  totalValue: number;
  totalFees: number;
  totalPnL: number;
  positionCount: number;
}

export function MetricsPanel({ totalValue, totalFees, totalPnL, positionCount }: MetricsPanelProps) {
  const formatUSD = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  const pnlColor = totalPnL >= 0 ? 'text-green-600' : 'text-red-600';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <MetricCard label="Total Value" value={formatUSD(totalValue)} />
      <MetricCard label="Total Fees Earned" value={formatUSD(totalFees)} />
      <MetricCard
        label="Unrealized P&L"
        value={formatUSD(totalPnL)}
        valueColor={pnlColor}
      />
      <MetricCard label="Positions" value={positionCount.toString()} />
    </div>
  );
}

export default MetricsPanel;
