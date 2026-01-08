import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPositions, trackAllPositions } from '../api/client';
import MetricsPanel from '../components/MetricsPanel';
import PositionCard from '../components/PositionCard';

function Dashboard() {
  const queryClient = useQueryClient();

  const { data: positions, isLoading, error } = useQuery({
    queryKey: ['positions'],
    queryFn: getPositions,
  });

  const trackAllMutation = useMutation({
    mutationFn: trackAllPositions,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['positions'] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading positions...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-700">Error loading positions: {(error as Error).message}</p>
      </div>
    );
  }

  const totalValue = positions?.reduce((sum, p) => sum + (p.metrics?.currentValueUSD || 0), 0) || 0;
  const totalFees = positions?.reduce((sum, p) => sum + (p.metrics?.totalFeesEarnedUSD || 0), 0) || 0;
  const totalPnL = positions?.reduce((sum, p) => sum + (p.metrics?.unrealizedPnLUSD || 0), 0) || 0;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <button
          onClick={() => trackAllMutation.mutate()}
          disabled={trackAllMutation.isPending}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {trackAllMutation.isPending ? 'Tracking...' : 'Track All'}
        </button>
      </div>

      <MetricsPanel
        totalValue={totalValue}
        totalFees={totalFees}
        totalPnL={totalPnL}
        positionCount={positions?.length || 0}
      />

      {positions && positions.length > 0 ? (
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Positions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {positions.map((position) => (
              <PositionCard key={position.token_id} position={position} />
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 p-8 text-center">
          <p className="text-gray-500 mb-4">No positions found</p>
          <a
            href="/discover"
            className="text-blue-600 hover:text-blue-700 font-medium"
          >
            Discover positions
          </a>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
