export interface HomeCategory {
  id: string;
  name: string;
  nameBn: string;
  slug: string;
  productCount: number;
}

export interface HomeProduct {
  id: string;
  title: string;
  titleBn: string;
  unitPrice: string;
  effectiveUnitPrice: string;
  discountPercent: number | null;
  discountEndsAt: string | null;
  isFeatured: boolean;
  unit: string;
  stockQuantity: string;
  grade: string;
  harvestDate: string;
  shelfLifeDays: number;
  expiresAt: string;
  category: {
    id: string;
    name: string;
    nameBn: string;
    slug: string;
  };
  farmer: {
    farmName: string | null;
    district: string | null;
  };
  cities: Array<{
    id: string;
    name: string;
    nameBn: string;
    deliveryFee: string;
  }>;
  images: Array<{
    id: string;
    url: string;
    sortOrder: number;
    isPrimary: boolean;
  }>;
}

export interface HomeBestSeller extends HomeProduct {
  soldQuantity: string;
}

export interface HomeFarmer {
  farmName: string;
  district: string;
  productCount: number;
  isDemo: boolean;
}

export interface HomeReview {
  id: string;
  rating: number;
  comment: string | null;
  reviewerFirstName: string;
  productId: string;
  productTitle: string;
  productTitleBn: string;
  isDemo: boolean;
  createdAt: string;
}

export interface HomeResponse {
  city: string | null;
  categories: HomeCategory[];
  deals: HomeProduct[];
  featured: HomeProduct[];
  freshHarvest: HomeProduct[];
  bestSellers: HomeBestSeller[];
  farmers: HomeFarmer[];
  latestReviews: HomeReview[];
}

export interface HomeFetchResult {
  data: HomeResponse | null;
  error: boolean;
}

export async function fetchHomeData(city?: string): Promise<HomeFetchResult> {
  const apiUrl = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');
  const qs = city ? `?city=${encodeURIComponent(city)}` : '';

  try {
    const response = await fetch(`${apiUrl}/api/home${qs}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      return { data: null, error: true };
    }

    const data = (await response.json()) as HomeResponse;
    return { data, error: false };
  } catch {
    return { data: null, error: true };
  }
}
