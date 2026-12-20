import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import fp from 'fastify-plugin';
import type { FastifyPluginAsync } from 'fastify';

export interface SwaggerPluginOptions {
  routePrefix: string;
}

const swaggerPlugin: FastifyPluginAsync<SwaggerPluginOptions> = async (app, opts) => {
  await app.register(swagger, {
    openapi: {
      openapi: '3.0.3',
      info: {
        title: 'PawsStore API',
        description:
          'REST API интернет-магазина PawsStore: JWT-аутентификация и RBAC (customer/admin), ' +
          'каталог товаров с фильтрацией и сортировкой на уровне PostgreSQL, кэширование каталога в Redis, ' +
          'серверная корзина с промокодами и загрузка изображений в Supabase Storage.',
        version: '1.0.0',
      },
      tags: [
        { name: 'Auth', description: 'Регистрация, вход и профиль текущего пользователя' },
        { name: 'Products', description: 'Каталог товаров (кэшируется в Redis) и CRUD для администратора' },
        { name: 'Cart', description: 'Корзина текущего пользователя и промокоды (нужен JWT)' },
        { name: 'Upload', description: 'Загрузка изображений товаров в Supabase Storage (только admin)' },
        { name: 'Health', description: 'Проверка состояния сервиса и зависимостей' },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'Токен из POST /api/auth/login или POST /api/auth/register',
          },
        },
      },
    },
  });

  await app.register(swaggerUi, {
    routePrefix: opts.routePrefix,
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true,
      persistAuthorization: true,
      displayRequestDuration: true,
    },
  });
};

export default fp(swaggerPlugin, { name: 'swagger' });
