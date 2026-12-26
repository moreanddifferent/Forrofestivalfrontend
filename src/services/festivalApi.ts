/**
 * Festival API client — connects to festivals-backend-v2.
 *
 * Falls back to inline data if VITE_API_URL is not set or the API is unreachable.
 */

import type { Festival } from '../types/festival';

const API_URL = import.meta.env.VITE_API_URL || '';

interface FestivalListResponse {
  festivals: Festival[];
  total: number;
  offset: number;
  limit: number;
}

interface CountryCount {
  country: string;
  count: number;
}

interface WishlistResponse {
  id: string;
  payload: Record<string, unknown>;
  created_at: string;
}

/**
 * Fetch festivals from the backend API.
 * Returns null if the API is unavailable (caller should fall back to mock data).
 */
export async function fetchFestivals(params?: {
  country?: string;
  from_date?: string;
  to_date?: string;
  category?: string;
  length?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<FestivalListResponse | null> {
  if (!API_URL) return null;

  try {
    const url = new URL('/v1/festivals', API_URL);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined) url.searchParams.set(key, String(value));
      });
    }

    const resp = await fetch(url.toString(), {
      headers: { 'Accept': 'application/json' },
    });

    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    console.warn('[festivalApi] API unreachable, using fallback data');
    return null;
  }
}

/**
 * Fetch a single festival by ID.
 */
export async function fetchFestival(id: string): Promise<Festival | null> {
  if (!API_URL) return null;

  try {
    const resp = await fetch(`${API_URL}/v1/festivals/${id}`, {
      headers: { 'Accept': 'application/json' },
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

/**
 * Fetch country list with counts.
 */
export async function fetchCountries(): Promise<CountryCount[] | null> {
  if (!API_URL) return null;

  try {
    const resp = await fetch(`${API_URL}/v1/countries`, {
      headers: { 'Accept': 'application/json' },
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

/**
 * Create a shareable wishlist.
 */
export async function createWishlist(
  payload: Record<string, unknown>
): Promise<WishlistResponse | null> {
  if (!API_URL) return null;

  try {
    const resp = await fetch(`${API_URL}/v1/wishlists`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload }),
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

/**
 * Get a shared wishlist by ID.
 */
export async function getWishlist(
  id: string
): Promise<WishlistResponse | null> {
  if (!API_URL) return null;

  try {
    const resp = await fetch(`${API_URL}/v1/wishlists/${id}`, {
      headers: { 'Accept': 'application/json' },
    });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

/**
 * Check if the API is available.
 */
export async function checkApiHealth(): Promise<boolean> {
  if (!API_URL) return false;

  try {
    const resp = await fetch(`${API_URL}/v1/health`, {
      signal: AbortSignal.timeout(3000),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

/** Whether the API client is configured (VITE_API_URL is set). */
export const isApiConfigured = (): boolean => !!API_URL;
