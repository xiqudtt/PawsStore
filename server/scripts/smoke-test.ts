const API_URL = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@pawsstore.dev';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Admin123!';
const CUSTOMER_EMAIL = process.env.CUSTOMER_EMAIL ?? 'customer@pawsstore.dev';
const CUSTOMER_PASSWORD = process.env.CUSTOMER_PASSWORD ?? 'Customer123!';

const SEEDED_PRODUCT_ID = '11111111-1111-4111-8111-000000000001';
const NIL_UUID = '00000000-0000-4000-8000-000000000000';
const INVALID_PROMO_MESSAGE = 'Неверный промокод';

interface ApiResponse {
  status: number;
  headers: Headers;
  body: any;
  text: string;
}

interface RequestOptions {
  token?: string;
  body?: unknown;
  headers?: Record<string, string>;
  rawBody?: BodyInit;
}

interface SectionContext {
  adminToken: string;
  customerToken: string;
  createdProductIds: string[];
}

let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(condition: unknown, message: string, extra?: unknown): void {
  if (condition) {
    passed += 1;
  } else {
    failed += 1;
    failures.push(message);
    const suffix = extra !== undefined ? ' - ' + safeJson(extra) : '';
    console.error('  x ' + message + suffix);
  }
}

function safeJson(value: unknown): string {
  try {
    return typeof value === 'string' ? value : JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function section(title: string): void {
  console.log('\n> ' + title);
}

async function api(
  method: string,
  path: string,
  options: RequestOptions = {},
): Promise<ApiResponse> {
  const { token, body, headers = {}, rawBody } = options;
  const finalHeaders: Record<string, string> = { ...headers };
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  let payload: BodyInit | undefined;
  if (rawBody !== undefined) {
    payload = rawBody;
  } else if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const response = await fetch(API_URL + path, {
    method,
    headers: finalHeaders,
    body: payload,
  });

  const text = await response.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  return { status: response.status, headers: response.headers, body: json, text };
}

function assertErrorShape(res: ApiResponse, expectedStatus: number, label: string): void {
  check(res.status === expectedStatus, `${label}: статус ${expectedStatus}`, res.status);
  const body = res.body ?? {};
  check(
    body.statusCode === expectedStatus &&
      typeof body.error === 'string' &&
      typeof body.message === 'string',
    `${label}: единый формат ошибки { statusCode, error, message }`,
    res.text,
  );
}

function isIsoDate(value: unknown): boolean {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

async function main(): Promise<void> {
  console.log(`PawsStore API smoke test -> ${API_URL}`);
  const stamp = Date.now();
  const createdProductIds: string[] = [];

  section('Health');
  const health = await api('GET', '/health');
  check(health.status === 200, 'GET /health -> 200', health.status);
  check(health.body?.checks?.database === 'up', 'PostgreSQL доступна', health.body);
  const redisUp: boolean = health.body?.checks?.redis === 'up';
  console.log(
    `  i Redis: ${health.body?.checks?.redis ?? 'unknown'}${redisUp ? '' : ' (кэш работает в деградированном режиме)'}`,
  );
  const healthAlias = await api('GET', '/api/health');
  check(healthAlias.status === 200, 'GET /api/health -> 200', healthAlias.status);

  section('Auth: register / login / me');
  const smokeEmail = `smoke+${stamp}@pawsstore.dev`;
  const smokePassword = 'SmokeTest123!';
  const register = await api('POST', '/api/auth/register', {
    body: { email: smokeEmail, password: smokePassword },
  });
  check(register.status === 201, 'POST /api/auth/register -> 201', register.status);
  check(
    typeof register.body?.token === 'string' && register.body.token.length > 20,
    'register возвращает JWT',
  );
  check(register.body?.user?.email === smokeEmail, 'register возвращает email в нижнем регистре');
  check(register.body?.user?.role === 'customer', 'register всегда создаёт роль customer');
  check(
    register.body?.user?.password_hash === undefined && register.body?.user?.passwordHash === undefined,
    'password_hash не возвращается',
  );
  check(isIsoDate(register.body?.user?.created_at), 'user.created_at в формате ISO');
  const smokeToken: string = register.body?.token;

  const duplicate = await api('POST', '/api/auth/register', {
    body: { email: smokeEmail.toUpperCase(), password: smokePassword },
  });
  assertErrorShape(duplicate, 409, 'повторная регистрация (email без учёта регистра)');

  const badRegister = await api('POST', '/api/auth/register', {
    body: { email: 'not-an-email', password: '123' },
  });
  assertErrorShape(badRegister, 400, 'регистрация с невалидными данными');
  check(
    Array.isArray(badRegister.body?.details) && badRegister.body.details.length >= 2,
    'ошибка валидации содержит details[] с полями',
    badRegister.body,
  );

  const loginAdmin = await api('POST', '/api/auth/login', {
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  check(loginAdmin.status === 200, 'POST /api/auth/login (admin) -> 200', loginAdmin.status);
  check(loginAdmin.body?.user?.role === 'admin', 'admin имеет роль admin');
  const adminToken: string = loginAdmin.body?.token;

  const loginCustomer = await api('POST', '/api/auth/login', {
    body: { email: CUSTOMER_EMAIL, password: CUSTOMER_PASSWORD },
  });
  check(loginCustomer.status === 200, 'POST /api/auth/login (customer) -> 200', loginCustomer.status);
  check(loginCustomer.body?.user?.role === 'customer', 'customer имеет роль customer');
  const customerToken: string = loginCustomer.body?.token;

  const wrongLogin = await api('POST', '/api/auth/login', {
    body: { email: ADMIN_EMAIL, password: 'WrongPassword123!' },
  });
  assertErrorShape(wrongLogin, 401, 'неверный пароль');

  const me = await api('GET', '/api/auth/me', { token: customerToken });
  check(
    me.status === 200 && me.body?.email === CUSTOMER_EMAIL.toLowerCase(),
    'GET /api/auth/me -> данные пользователя',
    me.body,
  );
  check(me.body?.password_hash === undefined, '/api/auth/me не возвращает password_hash');

  assertErrorShape(await api('GET', '/api/auth/me'), 401, '/api/auth/me без токена');
  assertErrorShape(
    await api('GET', '/api/auth/me', { token: 'not.a.jwt' }),
    401,
    '/api/auth/me с невалидным токеном',
  );

  const shared = { adminToken, customerToken, smokeToken, createdProductIds };
  await catalogSection({ ...shared, stamp, redisUp });
  await cartSection(shared);
  await uploadSection(shared);
  await deletionSection({ ...shared, redisUp });
  await miscSection(shared);

  console.log(`\n${'='.repeat(60)}`);
  console.log(`Пройдено проверок: ${passed}, провалено: ${failed}`);
  if (failed > 0) {
    console.error('Проваленные проверки:');
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exitCode = 1;
  } else {
    console.log('Все проверки smoke-теста пройдены');
  }
}

async function catalogSection(
  ctx: SectionContext & { stamp: number; redisUp: boolean },
): Promise<void> {
  const { stamp, redisUp, adminToken, customerToken, createdProductIds } = ctx;

  section('Products: каталог, фильтры, сортировка, пагинация');
  const listDefault = await api('GET', '/api/products');
  check(listDefault.status === 200, 'GET /api/products -> 200', listDefault.status);
  check(Array.isArray(listDefault.body?.items), 'ответ содержит items[]');
  check(
    listDefault.body?.meta?.current_page === 1 && listDefault.body?.meta?.limit === 12,
    'значения по умолчанию page=1, limit=12',
    listDefault.body?.meta,
  );
  check(listDefault.body?.meta?.total_items >= 16, 'seed содержит минимум 16 товаров', listDefault.body?.meta);
  check(
    listDefault.body?.meta?.total_pages === Math.ceil(listDefault.body.meta.total_items / 12),
    'total_pages = ceil(total_items / limit)',
  );

  const sample = listDefault.body?.items?.[0];
  if (sample) {
    check(typeof sample.price === 'number', 'price сериализуется числом');
    check(typeof sample.rating === 'number', 'rating - число');
    check(Array.isArray(sample.images) && sample.images.length >= 3, 'у товара минимум 3 изображения');
    check(Number.isInteger(sample.stock_quantity), 'stock_quantity - целое число');
    check(isIsoDate(sample.created_at), 'created_at - ISO дата');
    check(
      ['id', 'title', 'description', 'price', 'rating', 'images', 'stock_quantity', 'created_at'].every(
        (key) => key in sample,
      ),
      'товар содержит все поля контракта',
      Object.keys(sample),
    );
  }

  const cacheProbeSearch = `smoke-cache-${stamp}`;
  const probe1 = await api('GET', `/api/products?search=${cacheProbeSearch}`);
  check(
    probe1.status === 200 &&
      probe1.body?.items?.length === 0 &&
      probe1.body?.meta?.total_pages === 0,
    'поиск без совпадений возвращает пустой список и total_pages=0',
    probe1.body?.meta,
  );
  if (redisUp) {
    check(
      probe1.headers.get('x-cache') === 'MISS',
      'первый запрос с новым ключом -> X-Cache: MISS',
      probe1.headers.get('x-cache'),
    );
    const probe2 = await api('GET', `/api/products?search=${cacheProbeSearch}`);
    check(
      probe2.headers.get('x-cache') === 'HIT',
      'повторный запрос с тем же ключом -> X-Cache: HIT',
      probe2.headers.get('x-cache'),
    );
    check(safeJson(probe1.body) === safeJson(probe2.body), 'кэшированный ответ идентичен ответу из БД');
  }

  const warm1 = await api('GET', '/api/products?page=1&limit=5&sort_by=price&order=asc&min_rating=4');
  const warm2 = await api('GET', '/api/products?min_rating=4&order=asc&sort_by=price&limit=5&page=1');
  check(warm1.status === 200 && warm2.status === 200, 'запросы с переставленными параметрами -> 200');
  if (redisUp) {
    check(
      warm2.headers.get('x-cache') === 'HIT',
      'нормализованный ключ кэша не зависит от порядка параметров',
      warm2.headers.get('x-cache'),
    );
  }

  const searchLower = await api('GET', '/api/products?limit=100&search=carrier');
  check(
    searchLower.status === 200 && searchLower.body.items.length >= 2,
    'поиск "carrier" находит товары',
    searchLower.body?.meta,
  );
  check(
    searchLower.body.items.every(
      (p: any) => /carrier/i.test(p.title) || /carrier/i.test(p.description),
    ),
    'поиск ищет по title ИЛИ description',
  );
  const searchUpper = await api('GET', '/api/products?limit=100&search=CARRIER');
  check(
    searchUpper.body?.meta?.total_items === searchLower.body?.meta?.total_items,
    'поиск не зависит от регистра (carrier = CARRIER)',
  );
  const searchDesc = await api('GET', '/api/products?limit=100&search=orthopedic');
  check(
    searchDesc.body?.items?.some((p: any) => p.title === 'Memory Foam Pet Bed'),
    'поиск находит слово только в description',
  );

  const filtered = await api('GET', '/api/products?limit=100&min_price=20&max_price=50&min_rating=4');
  check(filtered.status === 200, 'фильтры min_price/max_price/min_rating -> 200', filtered.status);
  check(
    filtered.body.items.every((p: any) => p.price >= 20 && p.price <= 50 && p.rating >= 4),
    'все товары удовлетворяют min_price <= price <= max_price и rating >= min_rating',
  );
  check(
    filtered.body.items.length > 0 && filtered.body.items.length < listDefault.body.meta.total_items,
    'фильтр реально отсекает часть товаров',
  );

  const byPriceAsc = await api('GET', '/api/products?limit=100&sort_by=price&order=asc');
  const pricesAsc = byPriceAsc.body.items.map((p: any) => p.price);
  check(
    pricesAsc.every((price: number, i: number) => i === 0 || pricesAsc[i - 1] <= price),
    'sort_by=price&order=asc сортирует по возрастанию',
  );
  const byPriceDesc = await api('GET', '/api/products?limit=100&sort_by=price&order=desc');
  const pricesDesc = byPriceDesc.body.items.map((p: any) => p.price);
  check(
    pricesDesc.every((price: number, i: number) => i === 0 || pricesDesc[i - 1] >= price),
    'sort_by=price&order=desc сортирует по убыванию',
  );
  const byTitleAsc = await api('GET', '/api/products?limit=100&sort_by=title&order=asc');
  const byTitleDesc = await api('GET', '/api/products?limit=100&sort_by=title&order=desc');
  const titlesAsc = byTitleAsc.body.items.map((p: any) => p.id);
  const titlesDesc = byTitleDesc.body.items.map((p: any) => p.id);
  check(
    titlesAsc.length === titlesDesc.length &&
      safeJson([...titlesAsc].reverse()) === safeJson(titlesDesc),
    'sort_by=title: asc и desc дают обратный порядок (при уникальных названиях)',
  );

  const page1 = await api('GET', '/api/products?page=1&limit=5&sort_by=title&order=asc');
  const page2 = await api('GET', '/api/products?page=2&limit=5&sort_by=title&order=asc');
  check(
    page1.body.items.length === 5 && page2.body.items.length === 5,
    'пагинация limit=5 возвращает по 5 товаров',
  );
  check(
    page1.body.meta.current_page === 1 && page2.body.meta.current_page === 2,
    'meta.current_page корректен',
  );
  check(page1.body.meta.total_items === page2.body.meta.total_items, 'total_items одинаков на разных страницах');
  check(
    page1.body.items.every((p: any) => !page2.body.items.some((other: any) => other.id === p.id)),
    'страницы не пересекаются',
  );

  assertErrorShape(
    await api('GET', '/api/products?min_price=100&max_price=10'),
    400,
    'min_price > max_price',
  );
  assertErrorShape(await api('GET', '/api/products?page=0'), 400, 'page=0');
  assertErrorShape(await api('GET', '/api/products?limit=1000'), 400, 'limit=1000');
  assertErrorShape(await api('GET', '/api/products?sort_by=rating'), 400, 'sort_by=rating');
  assertErrorShape(await api('GET', '/api/products?order=random'), 400, 'order=random');
  const emptyParams = await api(
    'GET',
    '/api/products?search=&min_price=&max_price=&min_rating=&page=&limit=&sort_by=&order=',
  );
  check(
    emptyParams.status === 200,
    'пустые query-параметры (?search=&max_price=) игнорируются -> 200',
    emptyParams.status,
  );
  check(
    emptyParams.body?.meta?.limit === 12 && emptyParams.body?.meta?.current_page === 1,
    'пустые параметры используют значения по умолчанию',
    emptyParams.body?.meta,
  );

  const single = await api('GET', `/api/products/${SEEDED_PRODUCT_ID}`);
  check(
    single.status === 200 && single.body?.id === SEEDED_PRODUCT_ID,
    'GET /api/products/:id -> 200',
    single.status,
  );
  const singleCached = await api('GET', `/api/products/${SEEDED_PRODUCT_ID}`);
  if (redisUp) {
    check(
      singleCached.headers.get('x-cache') === 'HIT',
      'карточка товара кэшируется (X-Cache: HIT)',
      singleCached.headers.get('x-cache'),
    );
  }
  assertErrorShape(await api('GET', '/api/products/not-a-uuid'), 400, 'GET /api/products/:id с невалидным UUID');
  assertErrorShape(
    await api('GET', `/api/products/${NIL_UUID}`),
    404,
    'GET /api/products/:id несуществующего товара',
  );

  section('Products: RBAC администратора, мутации и инвалидация кэша');
  const newProductBody = {
    title: `Smoke Test Product ${stamp}`,
    description: 'Temporary product created by the smoke test for cache and cart checks.',
    price: 45.67,
    rating: 4.3,
    images: [
      'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=800&q=80',
    ],
    stock_quantity: 7,
  };

  assertErrorShape(await api('POST', '/api/products', { body: newProductBody }), 401, 'POST /api/products без токена');
  assertErrorShape(
    await api('POST', '/api/products', { token: customerToken, body: newProductBody }),
    403,
    'POST /api/products с ролью customer',
  );
  assertErrorShape(
    await api('POST', '/api/products', {
      token: adminToken,
      body: { ...newProductBody, images: ['https://example.com/1.jpg'] },
    }),
    400,
    'POST /api/products с 1 изображением',
  );
  assertErrorShape(
    await api('POST', '/api/products', {
      token: adminToken,
      body: { ...newProductBody, rating: 9 },
    }),
    400,
    'POST /api/products с rating > 5',
  );

  const created = await api('POST', '/api/products', { token: adminToken, body: newProductBody });
  check(created.status === 201, 'POST /api/products (admin) -> 201', created.status);
  check(
    created.body?.price === 45.67 && created.body?.stock_quantity === 7,
    'созданный товар возвращает переданные поля',
    created.body,
  );
  check(
    Array.isArray(created.body?.images) && created.body.images.length === 3,
    'созданный товар содержит 3 изображения',
  );
  const createdId: string = created.body?.id;
  if (createdId) createdProductIds.push(createdId);

  const listKey = '/api/products?page=1&limit=3&sort_by=price&order=asc';
  await api('GET', listKey);
  const warmBeforePatch = await api('GET', listKey);
  if (redisUp) {
    check(
      warmBeforePatch.headers.get('x-cache') === 'HIT',
      'каталог прогрет перед мутацией (X-Cache: HIT)',
      warmBeforePatch.headers.get('x-cache'),
    );
  }
  await api('GET', `/api/products/${SEEDED_PRODUCT_ID}`);

  const patched = await api('PATCH', `/api/products/${createdId}`, {
    token: adminToken,
    body: { price: 41.5, stock_quantity: 9 },
  });
  check(patched.status === 200, 'PATCH /api/products/:id (admin) -> 200', patched.status);
  check(
    patched.body?.price === 41.5 && patched.body?.stock_quantity === 9,
    'PATCH обновляет только переданные поля',
    patched.body,
  );
  check(patched.body?.title === newProductBody.title, 'PATCH не затирает остальные поля');

  assertErrorShape(
    await api('PATCH', `/api/products/${createdId}`, { token: customerToken, body: { price: 1 } }),
    403,
    'PATCH /api/products/:id (customer)',
  );
  assertErrorShape(
    await api('PATCH', `/api/products/${createdId}`, { token: adminToken, body: {} }),
    400,
    'PATCH /api/products/:id с пустым телом',
  );
  assertErrorShape(
    await api('PATCH', `/api/products/${NIL_UUID}`, { token: adminToken, body: { price: 1 } }),
    404,
    'PATCH несуществующего товара',
  );

  const afterPatchList = await api('GET', listKey);
  if (redisUp) {
    check(
      afterPatchList.headers.get('x-cache') === 'MISS',
      'после PATCH кэш каталога инвалидирован (X-Cache: MISS)',
      afterPatchList.headers.get('x-cache'),
    );
    const afterPatchWarm = await api('GET', listKey);
    check(
      afterPatchWarm.headers.get('x-cache') === 'HIT',
      'повторный запрос после PATCH снова кэшируется (X-Cache: HIT)',
      afterPatchWarm.headers.get('x-cache'),
    );
  }
  const afterPatchItem = await api('GET', `/api/products/${SEEDED_PRODUCT_ID}`);
  if (redisUp) {
    check(
      afterPatchItem.headers.get('x-cache') === 'MISS',
      'после PATCH кэш карточек товаров инвалидирован',
      afterPatchItem.headers.get('x-cache'),
    );
  }
  const updatedItem = await api('GET', `/api/products/${createdId}`);
  check(
    updatedItem.body?.price === 41.5,
    'GET /api/products/:id возвращает обновлённую цену',
    updatedItem.body?.price,
  );

  return;
}

async function cartSection(ctx: {
  smokeToken: string;
  customerToken: string;
  createdProductIds: string[];
}): Promise<void> {
  const { smokeToken, customerToken, createdProductIds } = ctx;
  const createdId = createdProductIds[0]!;
  const createdPrice = 41.5;
  const createdStock = 9;

  section('Cart: добавление, изменение, удаление, промокоды');
  const emptyCart = await api('GET', '/api/cart', { token: smokeToken });
  check(emptyCart.status === 200, 'GET /api/cart -> 200', emptyCart.status);
  check(Array.isArray(emptyCart.body?.items) && emptyCart.body.items.length === 0, 'новая корзина пуста');
  check(
    emptyCart.body?.promo === null &&
      emptyCart.body?.summary?.items_count === 0 &&
      emptyCart.body?.summary?.subtotal === 0 &&
      emptyCart.body?.summary?.discount === 0 &&
      emptyCart.body?.summary?.total === 0,
    'итоги пустой корзины нулевые, promo = null',
    emptyCart.body,
  );
  assertErrorShape(await api('GET', '/api/cart'), 401, 'GET /api/cart без токена');

  const added1 = await api('POST', '/api/cart/items', {
    token: smokeToken,
    body: { productId: createdId, quantity: 2 },
  });
  check(added1.status === 201, 'POST /api/cart/items -> 201', added1.status);
  check(
    added1.body?.items?.length === 1 && added1.body.items[0].quantity === 2,
    'товар добавлен с quantity=2',
    added1.body?.items,
  );
  check(added1.body?.items?.[0]?.product?.id === createdId, 'в позиции корзины есть объект product');
  check(
    added1.body?.items?.[0]?.lineTotal === 83,
    'lineTotal = price × quantity (41.5 × 2 = 83)',
    added1.body?.items?.[0]?.lineTotal,
  );
  check(
    added1.body?.summary?.items_count === 2 &&
      added1.body?.summary?.subtotal === 83 &&
      added1.body?.summary?.total === 83,
    'summary пересчитан',
    added1.body?.summary,
  );
  const cartItemId: string = added1.body?.items?.[0]?.id;

  const addedAgain = await api('POST', '/api/cart/items', {
    token: smokeToken,
    body: { productId: createdId, quantity: 1 },
  });
  check(
    addedAgain.status === 201 &&
      addedAgain.body?.items?.length === 1 &&
      addedAgain.body.items[0].quantity === 3,
    'повторное добавление суммирует количество (2 + 1 = 3)',
    addedAgain.body?.items,
  );

  const addedDefaultQty = await api('POST', '/api/cart/items', {
    token: smokeToken,
    body: { productId: SEEDED_PRODUCT_ID },
  });
  check(
    addedDefaultQty.status === 201 && addedDefaultQty.body?.items?.length === 2,
    'quantity по умолчанию = 1',
    addedDefaultQty.status,
  );
  const secondItem = addedDefaultQty.body?.items?.find(
    (item: any) => item.productId === SEEDED_PRODUCT_ID,
  );
  check(secondItem?.quantity === 1, 'товар без quantity добавлен с количеством 1');
  const seededPrice: number = secondItem?.product?.price ?? 0;
  check(seededPrice > 0, 'цена seed-товара получена из ответа', seededPrice);

  assertErrorShape(
    await api('POST', '/api/cart/items', {
      token: smokeToken,
      body: { productId: createdId, quantity: createdStock + 50 },
    }),
    409,
    'добавление больше остатка на складе',
  );
  assertErrorShape(
    await api('POST', '/api/cart/items', {
      token: smokeToken,
      body: { productId: NIL_UUID, quantity: 1 },
    }),
    404,
    'добавление несуществующего товара',
  );
  assertErrorShape(
    await api('POST', '/api/cart/items', {
      token: smokeToken,
      body: { productId: createdId, quantity: 0 },
    }),
    400,
    'добавление с quantity=0',
  );

  const patchedQty = await api('PATCH', `/api/cart/items/${cartItemId}`, {
    token: smokeToken,
    body: { quantity: 4 },
  });
  check(patchedQty.status === 200, 'PATCH /api/cart/items/:id -> 200', patchedQty.status);
  check(
    patchedQty.body?.items?.find((item: any) => item.id === cartItemId)?.quantity === 4,
    'PATCH изменяет количество позиции',
  );
  check(
    patchedQty.body?.summary?.subtotal === createdPrice * 4 + seededPrice,
    'subtotal пересчитан после PATCH',
    patchedQty.body?.summary,
  );
  assertErrorShape(
    await api('PATCH', `/api/cart/items/${cartItemId}`, {
      token: smokeToken,
      body: { quantity: createdStock + 1 },
    }),
    409,
    'PATCH quantity больше остатка',
  );
  assertErrorShape(
    await api('PATCH', `/api/cart/items/${NIL_UUID}`, { token: smokeToken, body: { quantity: 1 } }),
    404,
    'PATCH несуществующей позиции',
  );

  assertErrorShape(
    await api('PATCH', `/api/cart/items/${cartItemId}`, {
      token: customerToken,
      body: { quantity: 1 },
    }),
    404,
    'PATCH чужой позиции корзины',
  );
  assertErrorShape(
    await api('DELETE', `/api/cart/items/${cartItemId}`, { token: customerToken }),
    404,
    'DELETE чужой позиции корзины',
  );

  const invalidPromo = await api('POST', '/api/cart/apply-promo', {
    token: smokeToken,
    body: { code: 'DOES-NOT-EXIST' },
  });
  assertErrorShape(invalidPromo, 400, 'неверный промокод');
  check(
    invalidPromo.body?.message === INVALID_PROMO_MESSAGE,
    `сообщение о неверном промокоде ровно "${INVALID_PROMO_MESSAGE}"`,
    invalidPromo.body?.message,
  );

  const inactivePromo = await api('POST', '/api/cart/apply-promo', {
    token: smokeToken,
    body: { code: 'OLD10' },
  });
  assertErrorShape(inactivePromo, 400, 'неактивный промокод OLD10 (is_active = false)');
  check(
    inactivePromo.body?.message === INVALID_PROMO_MESSAGE,
    'неактивный промокод возвращает то же сообщение',
    inactivePromo.body?.message,
  );

  const emptyPromo = await api('POST', '/api/cart/apply-promo', {
    token: smokeToken,
    body: { code: '   ' },
  });
  assertErrorShape(emptyPromo, 400, 'пустой промокод');
  check(
    emptyPromo.body?.message === INVALID_PROMO_MESSAGE,
    'пустой промокод возвращает то же сообщение',
    emptyPromo.body?.message,
  );

  const appliedPromo = await api('POST', '/api/cart/apply-promo', {
    token: smokeToken,
    body: { code: '  save10 ' },
  });
  check(appliedPromo.status === 200, 'POST /api/cart/apply-promo (save10) -> 200', appliedPromo.status);
  check(
    appliedPromo.body?.promo?.code === 'SAVE10' &&
      appliedPromo.body?.promo?.discount_percentage === 10,
    'промокод нормализован (save10 -> SAVE10) и discount_percentage = 10',
    appliedPromo.body?.promo,
  );
  const subtotalCents = Math.round((createdPrice * 4 + seededPrice) * 100);
  const expectedDiscountCents = Math.round((subtotalCents * 10) / 100);
  check(
    appliedPromo.body?.summary?.subtotal === subtotalCents / 100,
    'subtotal не меняется при применении промокода',
    appliedPromo.body?.summary,
  );
  check(
    appliedPromo.body?.summary?.discount === expectedDiscountCents / 100,
    `discount = 10% от subtotal (${expectedDiscountCents / 100})`,
    appliedPromo.body?.summary,
  );
  check(
    appliedPromo.body?.summary?.total === (subtotalCents - expectedDiscountCents) / 100,
    `total = subtotal − discount (${(subtotalCents - expectedDiscountCents) / 100})`,
    appliedPromo.body?.summary,
  );

  const afterPromoChange = await api('PATCH', `/api/cart/items/${cartItemId}`, {
    token: smokeToken,
    body: { quantity: 1 },
  });
  const newSubtotalCents = Math.round((createdPrice + seededPrice) * 100);
  const newDiscountCents = Math.round((newSubtotalCents * 10) / 100);
  check(afterPromoChange.body?.promo?.code === 'SAVE10', 'промокод сохраняется при изменении корзины');
  check(
    afterPromoChange.body?.summary?.subtotal === newSubtotalCents / 100,
    'subtotal пересчитан с учётом промокода',
    afterPromoChange.body?.summary,
  );
  check(
    afterPromoChange.body?.summary?.discount === newDiscountCents / 100,
    'скидка пересчитана после изменения количества',
    afterPromoChange.body?.summary,
  );

  const removedPromo = await api('DELETE', '/api/cart/promo', { token: smokeToken });
  check(
    removedPromo.status === 200 && removedPromo.body?.promo === null,
    'DELETE /api/cart/promo убирает промокод',
    removedPromo.body?.promo,
  );
  check(
    removedPromo.body?.summary?.discount === 0 &&
      removedPromo.body?.summary?.total === newSubtotalCents / 100,
    'после удаления промокода discount = 0',
    removedPromo.body?.summary,
  );

  const removedItem = await api('DELETE', `/api/cart/items/${cartItemId}`, { token: smokeToken });
  check(removedItem.status === 200, 'DELETE /api/cart/items/:id -> 200', removedItem.status);
  check(
    removedItem.body?.items?.every((item: any) => item.id !== cartItemId) &&
      removedItem.body?.items?.length === 1,
    'позиция удалена из корзины',
  );
  const afterDeleteCart = await api('GET', '/api/cart', { token: smokeToken });
  check(
    afterDeleteCart.body?.items?.length === 1 && afterDeleteCart.body?.summary?.items_count === 1,
    'корзина сохраняет изменения',
    afterDeleteCart.body?.summary,
  );
}

async function deletionSection(ctx: {
  adminToken: string;
  customerToken: string;
  smokeToken: string;
  createdProductIds: string[];
  redisUp: boolean;
}): Promise<void> {
  const { adminToken, customerToken, smokeToken, createdProductIds, redisUp } = ctx;
  const stamp = Date.now();

  section('DELETE /api/products/:id: RBAC, каскад корзин и инвалидация кэша');
  const cascadeProduct = await api('POST', '/api/products', {
    token: adminToken,
    body: {
      title: `Smoke Cascade Product ${stamp}`,
      description: 'Temporary product used to verify ON DELETE CASCADE for cart items.',
      price: 12.34,
      rating: 4.0,
      images: [
        'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1573865526739-10659fec78a5?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1518791841217-8f162f1e1131?auto=format&fit=crop&w=800&q=80',
      ],
      stock_quantity: 5,
    },
  });
  check(cascadeProduct.status === 201, 'создан товар для проверки каскадного удаления', cascadeProduct.status);
  const cascadeId: string = cascadeProduct.body?.id;
  if (cascadeId) createdProductIds.push(cascadeId);

  const cartWithCascade = await api('POST', '/api/cart/items', {
    token: smokeToken,
    body: { productId: cascadeId, quantity: 2 },
  });
  check(cartWithCascade.status === 201, 'товар добавлен в корзину перед удалением', cartWithCascade.status);

  await api('GET', '/api/products?limit=2');
  const warmBeforeDelete = await api('GET', '/api/products?limit=2');
  if (redisUp) {
    check(
      warmBeforeDelete.headers.get('x-cache') === 'HIT',
      'кэш прогрет перед удалением',
      warmBeforeDelete.headers.get('x-cache'),
    );
  }

  assertErrorShape(
    await api('DELETE', `/api/products/${cascadeId}`, { token: customerToken }),
    403,
    'DELETE /api/products/:id (customer)',
  );
  assertErrorShape(
    await api('DELETE', `/api/products/${cascadeId}`),
    401,
    'DELETE /api/products/:id без токена',
  );

  const deleted = await api('DELETE', `/api/products/${cascadeId}`, { token: adminToken });
  check(
    deleted.status === 204 && deleted.text === '',
    'DELETE /api/products/:id (admin) -> 204 без тела',
    `${deleted.status} ${deleted.text}`,
  );

  const cartAfterCascade = await api('GET', '/api/cart', { token: smokeToken });
  check(
    cartAfterCascade.status === 200 &&
      cartAfterCascade.body?.items?.every((item: any) => item.productId !== cascadeId),
    'позиция удалённого товара исчезла из корзины (ON DELETE CASCADE)',
    cartAfterCascade.body?.items,
  );

  assertErrorShape(await api('GET', `/api/products/${cascadeId}`), 404, 'GET удалённого товара');
  assertErrorShape(
    await api('DELETE', `/api/products/${cascadeId}`, { token: adminToken }),
    404,
    'повторное DELETE товара',
  );
  assertErrorShape(
    await api('POST', '/api/cart/items', {
      token: smokeToken,
      body: { productId: cascadeId, quantity: 1 },
    }),
    404,
    'добавление удалённого товара в корзину',
  );

  const afterDeleteList = await api('GET', '/api/products?limit=2');
  if (redisUp) {
    check(
      afterDeleteList.headers.get('x-cache') === 'MISS',
      'после DELETE кэш каталога инвалидирован',
      afterDeleteList.headers.get('x-cache'),
    );
  }
}

async function uploadSection(ctx: {
  adminToken: string;
  customerToken: string;
}): Promise<void> {
  const { adminToken, customerToken } = ctx;

  section('Upload: RBAC и конфигурация Supabase Storage');
  const pngBytes = Uint8Array.from(
    atob(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    ),
    (char) => char.charCodeAt(0),
  );

  const formNoAuth = new FormData();
  formNoAuth.append('file', new Blob([pngBytes], { type: 'image/png' }), 'pixel.png');
  assertErrorShape(await api('POST', '/api/upload', { rawBody: formNoAuth }), 401, 'POST /api/upload без токена');

  const formCustomer = new FormData();
  formCustomer.append('file', new Blob([pngBytes], { type: 'image/png' }), 'pixel.png');
  assertErrorShape(
    await api('POST', '/api/upload', { token: customerToken, rawBody: formCustomer }),
    403,
    'POST /api/upload (customer)',
  );

  const formAdmin = new FormData();
  formAdmin.append('file', new Blob([pngBytes], { type: 'image/png' }), 'pixel.png');
  const uploadAdmin = await api('POST', '/api/upload', { token: adminToken, rawBody: formAdmin });
  if (uploadAdmin.status === 201) {
    check(
      typeof uploadAdmin.body?.url === 'string' && uploadAdmin.body.url.startsWith('http'),
      'POST /api/upload (admin) -> 201 с публичным URL',
      uploadAdmin.body,
    );
    console.log(`  i Supabase Storage настроен — загружен файл: ${uploadAdmin.body.url}`);
  } else {
    check(
      uploadAdmin.status === 503 || uploadAdmin.status === 502,
      'POST /api/upload (admin) без настроенного Supabase -> 503 (или 502 при ошибке Storage)',
      `${uploadAdmin.status} ${uploadAdmin.text}`,
    );
  }
}

async function miscSection(ctx: {
  adminToken: string;
  createdProductIds: string[];
}): Promise<void> {
  const { adminToken, createdProductIds } = ctx;

  section('CORS, Swagger, 404');
  const rootRedirect = await fetch(`${API_URL}/`, { redirect: 'manual' });
  check(rootRedirect.status === 302, 'GET / -> 302', rootRedirect.status);
  check(
    rootRedirect.headers.get('location') === '/docs',
    'GET / перенаправляет на /docs',
    rootRedirect.headers.get('location'),
  );
  const notFound = await api('GET', '/api/does-not-exist');
  assertErrorShape(notFound, 404, 'несуществующий маршрут');

  const preflight = await fetch(`${API_URL}/api/products`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  });
  check(
    preflight.status === 204 || preflight.status === 200,
    'CORS preflight OPTIONS /api/products -> 204',
    preflight.status,
  );
  const allowOrigin = preflight.headers.get('access-control-allow-origin');
  check(
    allowOrigin === '*' || allowOrigin === 'http://localhost:5173',
    'CORS разрешает Origin фронтенда',
    allowOrigin,
  );
  const allowHeaders = (preflight.headers.get('access-control-allow-headers') ?? '').toLowerCase();
  check(
    allowHeaders.includes('authorization') && allowHeaders.includes('content-type'),
    'CORS разрешает заголовки Authorization и Content-Type',
    allowHeaders,
  );

  const withOrigin = await fetch(`${API_URL}/api/products?limit=1`, {
    headers: { Origin: 'http://localhost:5173' },
  });
  check(
    withOrigin.headers.get('access-control-allow-origin') !== null,
    'CORS-заголовок присутствует в обычном ответе',
  );
  check(
    (withOrigin.headers.get('access-control-expose-headers') ?? '').toLowerCase().includes('x-cache'),
    'CORS открывает заголовок X-Cache для фронтенда',
    withOrigin.headers.get('access-control-expose-headers'),
  );

  const swaggerJson = await api('GET', '/docs/json');
  check(
    swaggerJson.status === 200 && swaggerJson.body?.openapi?.startsWith('3.'),
    'GET /docs/json возвращает OpenAPI 3.x',
    swaggerJson.status,
  );
  const paths: string[] = Object.keys(swaggerJson.body?.paths ?? {});
  for (const expectedPath of [
    '/api/auth/register',
    '/api/auth/login',
    '/api/products',
    '/api/products/{id}',
    '/api/cart',
    '/api/cart/items',
    '/api/cart/items/{id}',
    '/api/cart/apply-promo',
    '/api/upload',
  ]) {
    check(paths.includes(expectedPath), `Swagger содержит путь ${expectedPath}`);
  }
  check(
    Boolean(swaggerJson.body?.components?.securitySchemes?.bearerAuth),
    'Swagger описывает bearerAuth (JWT)',
  );
  const swaggerUi = await fetch(`${API_URL}/docs/`);
  check(swaggerUi.status === 200, 'GET /docs/ (Swagger UI) -> 200', swaggerUi.status);

  section('Cleanup');
  for (const id of createdProductIds) {
    const res = await api('DELETE', `/api/products/${id}`, { token: adminToken });
    check(res.status === 204 || res.status === 404, `удалён временный товар ${id}`, res.status);
  }
}

main().catch((error) => {
  console.error('\nSmoke test crashed:', error);
  process.exit(1);
});
