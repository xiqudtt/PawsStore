import { Prisma, type CartItem, type Product, type PromoCode } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { serializeCart, serializeProduct, serializeUser } from '../src/utils/serialize.js';

const createdAt = new Date('2026-12-01T10:00:00.000Z');

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: '11111111-1111-4111-8111-000000000001',
    title: 'Memory Foam Pet Bed',
    description: 'Orthopedic bed',
    price: new Prisma.Decimal('64.50'),
    rating: 4.8,
    images: ['https://example.com/1.jpg', 'https://example.com/2.jpg', 'https://example.com/3.jpg'],
    stockQuantity: 20,
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

function makePromo(overrides: Partial<PromoCode> = {}): PromoCode {
  return {
    id: '22222222-2222-4222-8222-000000000001',
    code: 'SAVE10',
    discountPercentage: 10,
    isActive: true,
    createdAt,
    ...overrides,
  };
}

function makeItem(id: string, product: Product, quantity: number): CartItem & { product: Product } {
  return {
    id,
    cartId: '33333333-3333-4333-8333-000000000001',
    productId: product.id,
    quantity,
    createdAt,
    updatedAt: createdAt,
    product,
  };
}

describe('serializeUser', () => {
  it('returns snake_case fields and never exposes the password hash', () => {
    const dto = serializeUser({
      id: '44444444-4444-4444-8444-000000000001',
      email: 'admin@pawsstore.dev',
      role: 'admin',
      createdAt,
    });
    expect(dto).toEqual({
      id: '44444444-4444-4444-8444-000000000001',
      email: 'admin@pawsstore.dev',
      role: 'admin',
      created_at: '2026-12-01T10:00:00.000Z',
    });
  });
});

describe('serializeProduct', () => {
  it('converts Prisma Decimal price to a number and uses snake_case', () => {
    const dto = serializeProduct(makeProduct());
    expect(dto).toEqual({
      id: '11111111-1111-4111-8111-000000000001',
      title: 'Memory Foam Pet Bed',
      description: 'Orthopedic bed',
      price: 64.5,
      rating: 4.8,
      images: ['https://example.com/1.jpg', 'https://example.com/2.jpg', 'https://example.com/3.jpg'],
      stock_quantity: 20,
      created_at: '2026-12-01T10:00:00.000Z',
    });
    expect(typeof dto.price).toBe('number');
    expect(dto).not.toHaveProperty('stockQuantity');
    expect(dto).not.toHaveProperty('createdAt');
  });

  it('rounds prices to 2 decimal places', () => {
    const dto = serializeProduct(makeProduct({ price: new Prisma.Decimal('10.999') }));
    expect(dto.price).toBe(11);
  });
});

describe('serializeCart', () => {
  const bed = makeProduct();
  const carrier = makeProduct({
    id: '11111111-1111-4111-8111-000000000002',
    title: 'Airline-Approved Pet Travel Carrier',
    price: new Prisma.Decimal('54.99'),
  });

  it('returns an empty cart without promo', () => {
    const dto = serializeCart({ id: 'cart-1', items: [], promoCode: null });
    expect(dto).toEqual({
      id: 'cart-1',
      items: [],
      promo: null,
      summary: { items_count: 0, subtotal: 0, discount: 0, total: 0 },
    });
  });

  it('calculates line totals and summary without promo', () => {
    const dto = serializeCart({
      id: 'cart-1',
      items: [makeItem('item-1', bed, 2), makeItem('item-2', carrier, 1)],
      promoCode: null,
    });

    expect(dto.items).toHaveLength(2);
    expect(dto.items[0]).toMatchObject({
      id: 'item-1',
      productId: bed.id,
      quantity: 2,
      lineTotal: 129,
    });
    expect(dto.items[1]).toMatchObject({
      id: 'item-2',
      productId: carrier.id,
      quantity: 1,
      lineTotal: 54.99,
    });

    expect(dto.promo).toBeNull();
    expect(dto.summary).toEqual({
      items_count: 3,
      subtotal: 183.99,
      discount: 0,
      total: 183.99,
    });
  });

  it('applies an active promo code and rounds the discount', () => {
    const dto = serializeCart({
      id: 'cart-1',
      items: [makeItem('item-1', bed, 2), makeItem('item-2', carrier, 1)],
      promoCode: makePromo(),
    });

    expect(dto.promo).toEqual({ code: 'SAVE10', discount_percentage: 10 });

    expect(dto.summary).toEqual({
      items_count: 3,
      subtotal: 183.99,
      discount: 18.4,
      total: 165.59,
    });
  });

  it('ignores a promo code that has been deactivated after it was applied', () => {
    const dto = serializeCart({
      id: 'cart-1',
      items: [makeItem('item-1', bed, 1)],
      promoCode: makePromo({ isActive: false }),
    });

    expect(dto.promo).toBeNull();
    expect(dto.summary).toEqual({
      items_count: 1,
      subtotal: 64.5,
      discount: 0,
      total: 64.5,
    });
  });

  it('supports promo codes with a custom discount percentage', () => {
    const dto = serializeCart({
      id: 'cart-1',
      items: [makeItem('item-1', bed, 1)],
      promoCode: makePromo({ code: 'SAVE25', discountPercentage: 25 }),
    });

    expect(dto.promo).toEqual({ code: 'SAVE25', discount_percentage: 25 });
    expect(dto.summary).toEqual({
      items_count: 1,
      subtotal: 64.5,
      discount: 16.13,
      total: 48.37,
    });
  });
});
