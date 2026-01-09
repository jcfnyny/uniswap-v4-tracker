import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getConfig, getPositions, discoverPositions } from '../api/client';

function Discover() {
  const queryClient = useQueryClient();
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);
  const [walletAddress, setWalletAddress] = useState('');

  const { data: config } = useQuery({
    queryKey: ['config'],
    queryFn: getConfig,
  });

  const { data: existingPositions } = useQuery({
    queryKey: ['positions'],
    queryFn: getPositions,
  });

  // Initialize wallet address from config
  useEffect(() => {
    if (config?.walletAddress && !walletAddress) {
      setWalletAddress(config.walletAddress);
    }
  }, [config, walletAddress]);

  const discoverMutation = useMutation({
    mutationFn: (address: string) => discoverPositions(address),
    onSuccess: (data) => {
      setDiscoveredIds(data.tokenIds);
      queryClient.invalidateQueries({ queryKey: ['positions'] });
    },
  });

  const existingTokenIds = new Set(existingPositions?.map(p => p.token_id) || []);

  const isValidAddress = /^0x[a-fA-F0-9]{40}$/.test(walletAddress);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isValidAddress) {
      discoverMutation.mutate(walletAddress);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Discover Positions</h1>
        <p className="mt-1 text-gray-500">
          Find Uniswap V4 positions for any wallet address
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="space-y-4">
          <div>
            <label htmlFor="walletAddress" className="block text-sm font-medium text-gray-700 mb-1">
              Wallet Address
            </label>
            <input
              id="walletAddress"
              type="text"
              value={walletAddress}
              onChange={(e) => setWalletAddress(e.target.value)}
              placeholder="0x..."
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                walletAddress && !isValidAddress
                  ? 'border-red-300 bg-red-50'
                  : 'border-gray-300 bg-white'
              }`}
            />
            {walletAddress && !isValidAddress && (
              <p className="mt-1 text-xs text-red-500">
                Please enter a valid Ethereum address (0x followed by 40 hex characters)
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={discoverMutation.isPending || !isValidAddress}
            className="w-full inline-flex justify-center items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {discoverMutation.isPending ? 'Discovering...' : 'Discover Positions'}
          </button>
        </div>
      </form>

      {discoverMutation.isError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-700">
            Error discovering positions: {(discoverMutation.error as Error).message}
          </p>
        </div>
      )}

      {discoveredIds.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Discovered Positions ({discoveredIds.length})
          </h2>
          <div className="space-y-2">
            {discoveredIds.map((tokenId) => {
              const isExisting = existingTokenIds.has(tokenId);
              return (
                <div
                  key={tokenId}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center space-x-3">
                    <span className="font-medium">Position #{tokenId}</span>
                    {isExisting ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">
                        Already Tracked
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-700">
                        New
                      </span>
                    )}
                  </div>
                  <Link
                    to={`/position/${tokenId}`}
                    className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                  >
                    View Details
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {discoverMutation.isSuccess && discoveredIds.length === 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <p className="text-yellow-700">
            No positions found for this wallet address
          </p>
        </div>
      )}
    </div>
  );
}

export default Discover;
