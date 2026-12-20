import { Prisma, type PrismaClient, type Product } from '@prisma/client';
import {
  buildCatalogCacheKey,
  buildProductItemCacheKey,
  type ProductSortField,
  type SortOrder,
} from '../utils/cache-key.js';
import { badRequest, notFound } from '../utils/errors.js';
import { roundMoney } from '../utils/money.js';
import { serializeProduct, type ProductDto } from '../utils/serialize.js';
import type { CatalogCache } from './catalog-cache.service.js';

export interface ListProductsQuery {
  page: number;
  limit: number;
  search?: string;
  min_price?: number;
  max_price?: number;
  min_rating?: number;
  sort_by: ProductSortField;
  order: SortOrder;
}

export interface ProductListMeta {
  total_items: number;
  total_pages: number;
  current_page: number;
  limit: number;
}

export interface ProductListResponse {
  items: ProductDto[];
  meta: ProductListMeta;
}

export interface CreateProductInput {
  title: string;
  description: string;
  price: number;
  rating?: number;
  images: string[];
  stock_quantity: number;
}

export type UpdateProductInput = Partial<CreateProductInput>;

export interface ServiceResult<T> {
  data: T;
  cacheHit: boolean;
}

export class ProductService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly cache: CatalogCache,
  ) {}

  async list(query: ListProductsQuery): Promise<ServiceResult<ProductListResponse>> {
    if (
      query.min_price !== undefined &&
      query.max_price !== undefined &&
      query.min_price > query.max_price
    ) {
      throw badRequest('min_price не может быть больше max_price');
    }

    const search = query.search?.trim();
    const normalized: ListProductsQuery = {
      page: query.page,
      limit: query.limit,
      sort_by: query.sort_by,
      order: query.order,
      ...(search ? { search } : {}),
      ...(query.min_price !== undefined ? { min_price: query.min_price } : {}),
      ...(query.max_price !== undefined ? { max_price: query.max_price } : {}),
      ...(query.min_rating !== undefined ? { min_rating: query.min_rating } : {}),
    };

    const cacheKey = buildCatalogCacheKey(normalized);
    const cached = await this.cache.get<ProductListResponse>(cacheKey);
    if (cached) {
      return { data: cached, cacheHit: true };
    }

    const where: Prisma.ProductWhereInput = {};

    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (normalized.min_price !== undefined || normalized.max_price !== undefined) {
      where.price = {
        ...(normalized.min_price !== undefined
          ? { gte: new Prisma.Decimal(normalized.min_price) }
          : {}),
        ...(normalized.max_price !== undefined
          ? { lte: new Prisma.Decimal(normalized.max_price) }
          : {}),
      };
    }

    if (normalized.min_rating !== undefined) {
      where.rating = { gte: normalized.min_rating };
    }

    const orderBy: Prisma.ProductOrderByWithRelationInput[] =
      normalized.sort_by === 'price'
        ? [{ price: normalized.order }, { id: 'asc' }]
        : [{ title: normalized.order }, { id: 'asc' }];

    const skip = (normalized.page - 1) * normalized.limit;

    const [totalItems, products] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: normalized.limit,
      }),
    ]);

    const response: ProductListResponse = {
      items: products.map(serializeProduct),
      meta: {
        total_items: totalItems,
        total_pages: Math.ceil(totalItems / normalized.limit),
        current_page: normalized.page,
        limit: normalized.limit,
      },
    };

    await this.cache.set(cacheKey, response);
    return { data: response, cacheHit: false };
  }

  async getById(id: string): Promise<ServiceResult<ProductDto>> {
    const cacheKey = buildProductItemCacheKey(id);
    const cached = await this.cache.get<ProductDto>(cacheKey);
    if (cached) {
      return { data: cached, cacheHit: true };
    }

    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw notFound('Товар не найден');
    }

    const dto = serializeProduct(product);
    await this.cache.set(cacheKey, dto);
    return { data: dto, cacheHit: false };
  }

  async create(input: CreateProductInput): Promise<ProductDto> {
    const product = await this.prisma.product.create({
      data: {
        title: input.title.trim(),
        description: input.description.trim(),
        price: new Prisma.Decimal(roundMoney(input.price).toFixed(2)),
        rating: input.rating ?? 0,
        images: input.images,
        stockQuantity: input.stock_quantity,
      },
    });

    await this.cache.invalidateAll();
    return serializeProduct(product);
  }

  async update(id: string, input: UpdateProductInput): Promise<ProductDto> {
    await this.ensureExists(id);

    const data: Prisma.ProductUpdateInput = {};
    if (input.title !== undefined) data.title = input.title.trim();
    if (input.description !== undefined) data.description = input.description.trim();
    if (input.price !== undefined) {
      data.price = new Prisma.Decimal(roundMoney(input.price).toFixed(2));
    }
    if (input.rating !== undefined) data.rating = input.rating;
    if (input.images !== undefined) data.images = input.images;
    if (input.stock_quantity !== undefined) data.stockQuantity = input.stock_quantity;

    const product = await this.prisma.product.update({ where: { id }, data });

    await this.cache.invalidateAll();
    return serializeProduct(product);
  }

  async remove(id: string): Promise<void> {
    await this.ensureExists(id);

    await this.prisma.product.delete({ where: { id } });

    await this.cache.invalidateAll();
  }

  private async ensureExists(id: string): Promise<Product> {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) {
      throw notFound('Товар не найден');
    }
    return product;
  }
}
