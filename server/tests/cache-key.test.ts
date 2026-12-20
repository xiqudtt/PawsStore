import { describe, expect, it } from 'vitest';
import {
  PRODUCTS_CACHE_PREFIX,
  buildCatalogCacheKey,
  buildProductItemCacheKey,
  type CatalogCacheQuery,
} from '../src/utils/cache-key.js';

const baseQuery: CatalogCacheQuery = {
  page: 1,
  limit: 12,
  sort_by: 'title',
  order: 'asc',
};

describe('buildCatalogCacheKey', () => {
  it('uses the products: prefix and a fixed parameter order', () => {
    const key = buildCatalogCacheKey(baseQuery);
    expect(key).toBe('products:page=1&limit=12&sort_by=title&order=asc');
    expect(key.startsWith(PRODUCTS_CACHE_PREFIX)).toBe(true);
  });

  it('includes optional filters in a deterministic order', () => {
    const key = buildCatalogCacheKey({
      page: 2,
      limit: 24,
      sort_by: 'price',
      order: 'desc',
      search: 'cat bed',
      min_price: 10,
      max_price: 50.5,
      min_rating: 4,
    });
    expect(key).toBe(
      'products:page=2&limit=24&sort_by=price&order=desc&search=cat+bed&min_price=10&max_price=50.5&min_rating=4',
    );
  });

  it('produces the same key regardless of query-string parameter order', () => {
    const first = buildCatalogCacheKey({
      page: 1,
      limit: 12,
      sort_by: 'price',
      order: 'asc',
      min_price: 5,
      max_price: 30,
    });
    const second = buildCatalogCacheKey({
      order: 'asc',
      max_price: 30,
      sort_by: 'price',
      limit: 12,
      min_price: 5,
      page: 1,
    } as CatalogCacheQuery);
    expect(first).toBe(second);
  });

  it('omits empty search and treats whitespace-only search as absent', () => {
    expect(buildCatalogCacheKey({ ...baseQuery, search: '   ' })).toBe(
      'products:page=1&limit=12&sort_by=title&order=asc',
    );
    expect(buildCatalogCacheKey({ ...baseQuery, search: '  dog  ' })).toBe(
      'products:page=1&limit=12&sort_by=title&order=asc&search=dog',
    );
  });

  it('distinguishes different pages, sorts and numeric filters', () => {
    const keys = new Set([
      buildCatalogCacheKey(baseQuery),
      buildCatalogCacheKey({ ...baseQuery, page: 2 }),
      buildCatalogCacheKey({ ...baseQuery, limit: 24 }),
      buildCatalogCacheKey({ ...baseQuery, sort_by: 'price' }),
      buildCatalogCacheKey({ ...baseQuery, order: 'desc' }),
      buildCatalogCacheKey({ ...baseQuery, min_price: 0 }),
      buildCatalogCacheKey({ ...baseQuery, max_price: 100 }),
      buildCatalogCacheKey({ ...baseQuery, min_rating: 0 }),
    ]);
    expect(keys.size).toBe(8);
  });

  it('keeps zero as a meaningful filter value', () => {
    const key = buildCatalogCacheKey({ ...baseQuery, min_price: 0, min_rating: 0 });
    expect(key).toContain('min_price=0');
    expect(key).toContain('min_rating=0');
  });
});

describe('buildProductItemCacheKey', () => {
  it('shares the products: prefix so invalidation covers single products', () => {
    const id = '11111111-1111-4111-8111-000000000001';
    const key = buildProductItemCacheKey(id);
    expect(key).toBe(`products:item:${id}`);
    expect(key.startsWith(PRODUCTS_CACHE_PREFIX)).toBe(true);
  });
});
