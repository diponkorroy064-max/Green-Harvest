import type { CatalogProductDetail, PublicCity } from './catalog-api';

const apiUrl = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

export async function fetchPublicCitiesServer(): Promise<{
  cities: PublicCity[];
  error: boolean;
}> {
  try {
    const res = await fetch(`${apiUrl}/api/cities`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return { cities: [], error: true };
    }

    const data = (await res.json()) as { cities?: PublicCity[] };
    return { cities: Array.isArray(data.cities) ? data.cities : [], error: false };
  } catch {
    return { cities: [], error: true };
  }
}

export async function fetchCatalogProductDetailServer(
  id: string,
): Promise<CatalogProductDetail | null> {
  try {
    const res = await fetch(`${apiUrl}/api/catalog/${encodeURIComponent(id)}`, {
      cache: 'no-store',
    });

    if (res.status === 404) {
      return null;
    }

    if (!res.ok) {
      return null;
    }

    const data = (await res.json()) as { product?: CatalogProductDetail };
    return data.product ?? null;
  } catch {
    return null;
  }
}
