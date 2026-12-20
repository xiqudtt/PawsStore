import type { FastifyPluginAsync, preHandlerHookHandler } from 'fastify';
import {
  createProductRouteSchema,
  deleteProductRouteSchema,
  getProductRouteSchema,
  listProductsRouteSchema,
  updateProductRouteSchema,
} from '../schemas/product.js';
import { CatalogCache } from '../services/catalog-cache.service.js';
import {
  ProductService,
  type CreateProductInput,
  type ListProductsQuery,
  type UpdateProductInput,
} from '../services/product.service.js';

interface IdParams {
  id: string;
}

export const productRoutes: FastifyPluginAsync = async (app) => {
  const cache = new CatalogCache(app.redis, app.config.CACHE_TTL_SECONDS, app.log);
  const productService = new ProductService(app.prisma, cache);

  const adminOnly: preHandlerHookHandler[] = [app.authenticate, app.requireRole('admin')];

  app.get<{ Querystring: ListProductsQuery }>(
    '/api/products',
    { schema: listProductsRouteSchema },
    async (request, reply) => {
      const { data, cacheHit } = await productService.list(request.query);
      reply.header('X-Cache', cacheHit ? 'HIT' : 'MISS');
      return reply.send(data);
    },
  );

  app.get<{ Params: IdParams }>(
    '/api/products/:id',
    { schema: getProductRouteSchema },
    async (request, reply) => {
      const { data, cacheHit } = await productService.getById(request.params.id);
      reply.header('X-Cache', cacheHit ? 'HIT' : 'MISS');
      return reply.send(data);
    },
  );

  app.post<{ Body: CreateProductInput }>(
    '/api/products',
    { schema: createProductRouteSchema, preHandler: adminOnly },
    async (request, reply) => {
      const product = await productService.create(request.body);
      return reply.code(201).send(product);
    },
  );

  app.patch<{ Params: IdParams; Body: UpdateProductInput }>(
    '/api/products/:id',
    { schema: updateProductRouteSchema, preHandler: adminOnly },
    async (request) => productService.update(request.params.id, request.body),
  );

  app.delete<{ Params: IdParams }>(
    '/api/products/:id',
    { schema: deleteProductRouteSchema, preHandler: adminOnly },
    async (request, reply) => {
      await productService.remove(request.params.id);
      return reply.code(204).send();
    },
  );
};
