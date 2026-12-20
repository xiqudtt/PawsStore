export const PRODUCTS_CACHE_PREFIX = 'products:';

export type ProductSortField = 'price' | 'title';
export type SortOrder = 'asc' | 'desc';

export interface CatalogCacheQuery {
  page: number;
  limit: number;
  search?: string;
  min_price?: number;
  max_price?: number;
  min_rating?: number;
  sort_by: ProductSortField;
  order: SortOrder;
}

export function buildCatalogCacheKey(query: CatalogCacheQuery): string {
  const params = new URLSearchParams();
  params.set('page', String(query.page));
  params.set('limit', String(query.limit));
  params.set('sort_by', query.sort_by);
  params.set('order', query.order);

  const search = query.search?.trim();
  if (search) params.set('search', search);
  if (query.min_price !== undefined) params.set('min_price', String(query.min_price));
  if (query.max_price !== undefined) params.set('max_price', String(query.max_price));
  if (query.min_rating !== undefined) params.set('min_rating', String(query.min_rating));

  return `${PRODUCTS_CACHE_PREFIX}${params.toString()}`;
}

export function buildProductItemCacheKey(productId: string): string {
  return `${PRODUCTS_CACHE_PREFIX}item:${productId}`;
}
