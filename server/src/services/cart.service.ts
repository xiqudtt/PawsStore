import { Prisma, type PrismaClient } from '@prisma/client';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { serializeCart, type CartDto } from '../utils/serialize.js';

const cartInclude = {
  items: {
    include: { product: true },
    orderBy: { createdAt: 'asc' },
  },
  promoCode: true,
} satisfies Prisma.CartInclude;

type FullCart = Prisma.CartGetPayload<{ include: typeof cartInclude }>;

export const INVALID_PROMO_MESSAGE = 'Неверный промокод';

export class CartService {
  constructor(private readonly prisma: PrismaClient) {}

  async getCart(userId: string): Promise<CartDto> {
    return this.loadCart(userId);
  }

  async addItem(userId: string, productId: string, quantity: number): Promise<CartDto> {
    const cart = await this.ensureCart(userId);

    await this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id: productId },
        select: { id: true, stockQuantity: true },
      });
      if (!product) {
        throw notFound('Товар не найден');
      }

      const existing = await tx.cartItem.findUnique({
        where: { cartId_productId: { cartId: cart.id, productId } },
        select: { id: true, quantity: true },
      });

      const newQuantity = (existing?.quantity ?? 0) + quantity;
      assertInStock(newQuantity, product.stockQuantity);

      if (existing) {
        await tx.cartItem.update({
          where: { id: existing.id },
          data: { quantity: newQuantity },
        });
      } else {
        await tx.cartItem.create({
          data: { cartId: cart.id, productId, quantity },
        });
      }
    });

    return this.loadCart(userId);
  }

  async updateItem(userId: string, itemId: string, quantity: number): Promise<CartDto> {
    const cart = await this.ensureCart(userId);

    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
      include: { product: { select: { stockQuantity: true } } },
    });
    if (!item) {
      throw notFound('Позиция корзины не найдена');
    }

    assertInStock(quantity, item.product.stockQuantity);

    await this.prisma.cartItem.update({
      where: { id: item.id },
      data: { quantity },
    });

    return this.loadCart(userId);
  }

  async removeItem(userId: string, itemId: string): Promise<CartDto> {
    const result = await this.prisma.cartItem.deleteMany({
      where: { id: itemId, cart: { userId } },
    });
    if (result.count === 0) {
      throw notFound('Позиция корзины не найдена');
    }

    return this.loadCart(userId);
  }

  async applyPromo(userId: string, rawCode: string): Promise<CartDto> {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      throw badRequest(INVALID_PROMO_MESSAGE);
    }

    const promo = await this.prisma.promoCode.findUnique({ where: { code } });
    if (!promo || !promo.isActive) {
      throw badRequest(INVALID_PROMO_MESSAGE);
    }

    const cart = await this.ensureCart(userId);
    await this.prisma.cart.update({
      where: { id: cart.id },
      data: { promoCodeId: promo.id },
    });

    return this.loadCart(userId);
  }

  async removePromo(userId: string): Promise<CartDto> {
    const cart = await this.ensureCart(userId);
    await this.prisma.cart.update({
      where: { id: cart.id },
      data: { promoCodeId: null },
    });
    return this.loadCart(userId);
  }

  private async ensureCart(userId: string): Promise<{ id: string }> {
    try {
      return await this.prisma.cart.upsert({
        where: { userId },
        update: {},
        create: { userId },
        select: { id: true },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const existing = await this.prisma.cart.findUnique({
          where: { userId },
          select: { id: true },
        });
        if (existing) return existing;
      }
      throw error;
    }
  }

  private async loadCart(userId: string): Promise<CartDto> {
    await this.ensureCart(userId);
    const cart: FullCart = await this.prisma.cart.findUniqueOrThrow({
      where: { userId },
      include: cartInclude,
    });
    return serializeCart(cart);
  }
}

function assertInStock(requestedQuantity: number, stockQuantity: number): void {
  if (stockQuantity <= 0) {
    throw conflict('Товара нет в наличии');
  }
  if (requestedQuantity > stockQuantity) {
    throw conflict(`Недостаточно товара на складе. Доступно: ${stockQuantity} шт.`);
  }
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  return (error as { code?: unknown }).code === 'P2002';
}
