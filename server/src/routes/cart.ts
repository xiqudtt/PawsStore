import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import {
  addCartItemRouteSchema,
  applyPromoRouteSchema,
  getCartRouteSchema,
  removeCartItemRouteSchema,
  removePromoRouteSchema,
  updateCartItemRouteSchema,
} from '../schemas/cart.js';
import { CartService } from '../services/cart.service.js';
import { unauthorized } from '../utils/errors.js';

interface IdParams {
  id: string;
}

interface AddItemBody {
  productId: string;
  quantity?: number;
}

interface UpdateItemBody {
  quantity: number;
}

interface ApplyPromoBody {
  code: string;
}

function currentUserId(request: FastifyRequest): string {
  if (!request.authUser) throw unauthorized();
  return request.authUser.id;
}

export const cartRoutes: FastifyPluginAsync = async (app) => {
  const cartService = new CartService(app.prisma);

  app.addHook('preHandler', app.authenticate);

  app.get('/api/cart', { schema: getCartRouteSchema }, async (request) =>
    cartService.getCart(currentUserId(request)),
  );

  app.post<{ Body: AddItemBody }>(
    '/api/cart/items',
    { schema: addCartItemRouteSchema },
    async (request, reply) => {
      const cart = await cartService.addItem(
        currentUserId(request),
        request.body.productId,
        request.body.quantity ?? 1,
      );
      return reply.code(201).send(cart);
    },
  );

  app.patch<{ Params: IdParams; Body: UpdateItemBody }>(
    '/api/cart/items/:id',
    { schema: updateCartItemRouteSchema },
    async (request) =>
      cartService.updateItem(currentUserId(request), request.params.id, request.body.quantity),
  );

  app.delete<{ Params: IdParams }>(
    '/api/cart/items/:id',
    { schema: removeCartItemRouteSchema },
    async (request) => cartService.removeItem(currentUserId(request), request.params.id),
  );

  app.post<{ Body: ApplyPromoBody }>(
    '/api/cart/apply-promo',
    { schema: applyPromoRouteSchema },
    async (request) => cartService.applyPromo(currentUserId(request), request.body.code),
  );

  app.delete('/api/cart/promo', { schema: removePromoRouteSchema }, async (request) =>
    cartService.removePromo(currentUserId(request)),
  );
};
