import type {
  Position,
  PositionSnapshot,
  PositionMetrics,
  DailyPnL,
  PortfolioSummary,
  DiscoverResult,
  TrackAllResult,
  LivePositionData,
} from '../types';

const API_BASE = '/api';

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || 'Request failed');
  }

  return response.json();
}

export async function getPositions(): Promise<Position[]> {
  return fetchJson<Position[]>(`${API_BASE}/positions`);
}

export async function getPosition(tokenId: string): Promise<Position> {
  return fetchJson<Position>(`${API_BASE}/positions/${tokenId}`);
}

export async function getSnapshots(tokenId: string, limit = 100): Promise<PositionSnapshot[]> {
  return fetchJson<PositionSnapshot[]>(`${API_BASE}/positions/${tokenId}/snapshots?limit=${limit}`);
}

export async function getMetrics(tokenId: string): Promise<PositionMetrics> {
  return fetchJson<PositionMetrics>(`${API_BASE}/positions/${tokenId}/metrics`);
}

export async function getPnL(tokenId: string, days = 30): Promise<DailyPnL[]> {
  return fetchJson<DailyPnL[]>(`${API_BASE}/positions/${tokenId}/pnl?days=${days}`);
}

export async function trackPosition(tokenId: string): Promise<PositionSnapshot> {
  return fetchJson<PositionSnapshot>(`${API_BASE}/positions/${tokenId}/track`, {
    method: 'POST',
  });
}

export async function discoverPositions(walletAddress?: string): Promise<DiscoverResult> {
  return fetchJson<DiscoverResult>(`${API_BASE}/positions/discover`, {
    method: 'POST',
    body: JSON.stringify({ walletAddress }),
  });
}

export async function trackAllPositions(): Promise<TrackAllResult> {
  return fetchJson<TrackAllResult>(`${API_BASE}/positions/track-all`, {
    method: 'POST',
  });
}

export async function getPortfolioSummary(): Promise<PortfolioSummary> {
  return fetchJson<PortfolioSummary>(`${API_BASE}/portfolio/summary`);
}

export async function getConfig(): Promise<{ walletAddress: string }> {
  return fetchJson<{ walletAddress: string }>(`${API_BASE}/config`);
}

export async function getLivePositionData(tokenId: string): Promise<LivePositionData> {
  return fetchJson<LivePositionData>(`${API_BASE}/positions/${tokenId}/live`);
}
