import type { CatalogProductDetail } from './catalog-api';

const apiUrl = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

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
