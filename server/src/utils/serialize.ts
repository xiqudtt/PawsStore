import type { Cart, CartItem, Product, PromoCode, User } from '@prisma/client';
import type { UserDto } from '../types/auth.js';
import { calculateTotals, fromCents, roundMoney, toCents } from './money.js';

export function serializeUser(user: Pick<User, 'id' | 'email' | 'role' | 'createdAt'>): UserDto {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    created_at: user.createdAt.toISOString(),
  };
}

export interface ProductDto {
  id: string;
  title: string;
  description: string;
  price: number;
  rating: number;
  images: string[];
  stock_quantity: number;
  created_at: string;
}

export function serializeProduct(product: Product): ProductDto {
  return {
    id: product.id,
    title: product.title,
    description: product.description,

    price: roundMoney(Number(product.price.toString())),
    rating: product.rating,
    images: product.images,
    stock_quantity: product.stockQuantity,
    created_at: product.createdAt.toISOString(),
  };
}

export interface CartItemDto {
  id: string;
  productId: string;
  quantity: number;
  product: ProductDto;
  lineTotal: number;
}

export interface CartPromoDto {
  code: string;
  discount_percentage: number;
}

export interface CartSummaryDto {
  items_count: number;
  subtotal: number;
  discount: number;
  total: number;
}

export interface CartDto {
  id: string;
  items: CartItemDto[];
  promo: CartPromoDto | null;
  summary: CartSummaryDto;
}

export interface CartWithRelations extends Pick<Cart, 'id'> {
  items: Array<CartItem & { product: Product }>;
  promoCode: PromoCode | null;
}

export function serializeCart(cart: CartWithRelations): CartDto {
  const items: CartItemDto[] = cart.items.map((item) => {
    const product = serializeProduct(item.product);
    const lineTotalCents = toCents(product.price) * item.quantity;
    return {
      id: item.id,
      productId: item.productId,
      quantity: item.quantity,
      product,
      lineTotal: fromCents(lineTotalCents),
    };
  });

  const activePromo = cart.promoCode && cart.promoCode.isActive ? cart.promoCode : null;
  const totals = calculateTotals(
    items.map((item) => ({ price: item.product.price, quantity: item.quantity })),
    activePromo?.discountPercentage ?? 0,
  );

  return {
    id: cart.id,
    items,
    promo: activePromo
      ? { code: activePromo.code, discount_percentage: activePromo.discountPercentage }
      : null,
    summary: {
      items_count: items.reduce((sum, item) => sum + item.quantity, 0),
      ...totals,
    },
  };
}
