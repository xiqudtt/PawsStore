import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'bcryptjs';
import { PrismaClient, type Prisma } from '@prisma/client';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required to run the seed script');
}

const BCRYPT_ROUNDS = 10;

const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@pawsstore.dev').trim().toLowerCase();
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin123!';
const customerEmail = (process.env.SEED_CUSTOMER_EMAIL ?? 'customer@pawsstore.dev')
  .trim()
  .toLowerCase();
const customerPassword = process.env.SEED_CUSTOMER_PASSWORD ?? 'Customer123!';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

const PHOTO_IDS = [
  '1543466835-00a7907e9de1',
  '1552053831-71594a27632d',
  '1587300003388-59208cc962cb',
  '1514888286974-6c03e2ca1dba',
  '1573865526739-10659fec78a5',
  '1518791841217-8f162f1e1131',
  '1450778869180-41d0601e046e',
  '1601758228041-f3b2795255f1',
  '1530281700549-e82e7bf110d6',
  '1517849845537-4d257902454a',
  '1495360010541-f48722b34f7d',
  '1592194996308-7b43878e84a6',
  '1425082661705-1834bfd09dca',
  '1583512603805-3cc6b41f3edb',
  '1522276498395-f4f68f7f8454',
  '1601758174114-e711c0cbaa69',
];

const imageUrl = (photoId: string): string =>
  `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=800&q=80`;

const imagesFor = (index: number): string[] =>
  [0, 1, 2].map((offset) => imageUrl(PHOTO_IDS[(index + offset) % PHOTO_IDS.length]!));

const productId = (index: number): string =>
  `11111111-1111-4111-8111-${String(index + 1).padStart(12, '0')}`;

interface SeedProduct {
  title: string;
  description: string;
  price: string;
  rating: number;
  stock_quantity: number;
}

const PRODUCTS: SeedProduct[] = [
  {
    title: 'Airline-Approved Pet Travel Carrier',
    description:
      'Soft-sided pet carrier approved for airline cabin use. Features breathable mesh panels, a padded shoulder strap and a collapsible design for easy storage. The removable fleece pad keeps your pet comfortable on long trips and meets TSA in-cabin requirements.',
    price: '54.99',
    rating: 4.5,
    stock_quantity: 25,
  },
  {
    title: 'Soft-Sided Cat Carrier Backpack',
    description:
      'Ventilated backpack carrier designed for small cats and toy-breed dogs up to 15 lbs. The expandable rear panel gives your pet extra room, while the padded straps keep your hands free. Includes a safety tether and a washable base pad.',
    price: '39.99',
    rating: 4.2,
    stock_quantity: 18,
  },
  {
    title: 'Collapsible Dog Crate',
    description:
      'Heavy-duty steel crate with two doors and a secure locking latch. Sets up in seconds without tools and folds flat for travel or storage. Comes with a divider panel and a wipe-clean floor tray.',
    price: '89.00',
    rating: 4.0,
    stock_quantity: 12,
  },
  {
    title: 'Memory Foam Pet Bed',
    description:
      'Orthopedic memory foam bed that supports joints and muscles for dogs and cats of all ages. The bolstered edges create a cozy place to rest your head, and the removable cover is machine washable. Non-slip bottom keeps the bed in place on hardwood floors.',
    price: '64.50',
    rating: 4.8,
    stock_quantity: 20,
  },
  {
    title: 'Self-Warming Cat Cave Bed',
    description:
      'Plush cave bed with a self-warming layer that reflects your cat’s body heat — no electricity needed. The soft microfiber exterior and fluffy interior make it the perfect hiding spot on chilly evenings. Machine washable on a gentle cycle.',
    price: '32.00',
    rating: 4.3,
    stock_quantity: 30,
  },
  {
    title: 'Interactive Feather Cat Wand',
    description:
      'Flexible wand with replaceable feather attachments and a small bell to trigger your cat’s hunting instincts. Great for daily exercise and bonding. Comes with two spare feather refills and a bell.',
    price: '12.99',
    rating: 4.1,
    stock_quantity: 60,
  },
  {
    title: 'Puzzle Feeder Dog Toy',
    description:
      'Treat-dispensing puzzle toy that slows down fast eaters and provides mental stimulation. Adjustable difficulty levels keep dogs engaged, and the food-safe rubber is dishwasher safe. Suitable for small and medium dogs and puppies.',
    price: '24.99',
    rating: 4.6,
    stock_quantity: 40,
  },
  {
    title: 'Durable Rubber Chew Bone',
    description:
      'Natural-rubber chew bone built for aggressive chewers. The textured surface massages gums and helps clean teeth, while the bacon flavor keeps dogs interested. Rated for medium and large breeds.',
    price: '15.50',
    rating: 3.9,
    stock_quantity: 55,
  },
  {
    title: 'Smart Automatic Pet Feeder',
    description:
      'Programmable feeder with a 6-liter airtight hopper and a companion app for scheduling up to 10 meals per day. The stainless steel bowl is removable for quick cleaning, and the low-food sensor sends a notification to your phone. Battery backup keeps meals on time during power outages.',
    price: '79.99',
    rating: 4.7,
    stock_quantity: 15,
  },
  {
    title: 'Stainless Steel Slow Feeder Bowl',
    description:
      'Maze-style slow feeder insert sits in a non-slip stainless steel bowl and helps prevent bloating and vomiting. Holds up to 2 cups of dry or wet food. Both parts are dishwasher safe.',
    price: '18.75',
    rating: 4.2,
    stock_quantity: 45,
  },
  {
    title: 'Retractable Dog Leash',
    description:
      'Compact retractable leash with a 16 ft nylon tape, one-hand braking and a locking button. The ergonomic handle is comfortable on long walks, and the reflective tape improves visibility in the evening. Suitable for dogs up to 55 lbs.',
    price: '21.50',
    rating: 3.8,
    stock_quantity: 35,
  },
  {
    title: 'Adjustable Padded Pet Harness',
    description:
      'No-pull harness with four adjustment points for a snug, comfortable fit. Padded mesh lining prevents chafing, and two leash rings (back and chest) give you control on walks. Reflective stitching keeps evening walks safe.',
    price: '34.00',
    rating: 4.4,
    stock_quantity: 28,
  },
  {
    title: 'Deshedding Grooming Brush',
    description:
      'Stainless steel deshedding blade removes loose undercoat and reduces shedding around the house by up to 90%. The one-button self-cleaning design releases collected fur in seconds. Gentle enough for daily grooming.',
    price: '19.99',
    rating: 4.5,
    stock_quantity: 50,
  },
  {
    title: 'Portable Pet Water Bottle',
    description:
      'Leak-proof travel water bottle with a built-in trough that lets your dog drink on the go. One-hand operation returns unused water to the bottle with a simple press. Includes a carabiner clip for leashes and backpacks.',
    price: '16.99',
    rating: 4.0,
    stock_quantity: 42,
  },
  {
    title: 'Cat Scratching Post',
    description:
      'Sturdy sisal-wrapped scratching post with a weighted base that will not tip over. Helps keep claws healthy and protects your furniture. The dangling pom-pom toy adds extra play value.',
    price: '44.99',
    rating: 4.1,
    stock_quantity: 22,
  },
  {
    title: 'Ceramic Raised Food Bowl',
    description:
      'Elevated ceramic bowl set at a comfortable height for improved digestion and less neck strain. The heavy stoneware base prevents sliding and tipping. Dishwasher safe and free of lead and cadmium.',
    price: '27.50',
    rating: 4.6,
    stock_quantity: 26,
  },
];

const PROMO_CODES: Array<{ id: string; code: string; discountPercentage: number; isActive: boolean }> = [
  { id: '22222222-2222-4222-8222-000000000001', code: 'SAVE10', discountPercentage: 10, isActive: true },

  { id: '22222222-2222-4222-8222-000000000002', code: 'OLD10', discountPercentage: 10, isActive: false },
];

interface SeedUser {
  email: string;
  password: string;
  role: 'admin' | 'customer';
}

async function seedUser(user: SeedUser): Promise<void> {
  await prisma.user.upsert({
    where: { email: user.email },
    update: {},
    create: {
      email: user.email,
      passwordHash: await hash(user.password, BCRYPT_ROUNDS),
      role: user.role,
      cart: { create: {} },
    },
  });

  const existing = await prisma.user.findUnique({ where: { email: user.email }, select: { id: true } });
  if (!existing) {
    throw new Error(`Unable to find seeded user ${user.email}`);
  }

  await prisma.cart.upsert({
    where: { userId: existing.id },
    update: {},
    create: { userId: existing.id },
  });
}

async function main(): Promise<void> {
  console.log('Seeding PawsStore database...');

  await seedUser({ email: adminEmail, password: adminPassword, role: 'admin' });
  await seedUser({
    email: customerEmail,
    password: customerPassword,
    role: 'customer',
  });
  console.log(`  users: ready (${adminEmail}, ${customerEmail})`);

  for (const promo of PROMO_CODES) {
    await prisma.promoCode.upsert({
      where: { code: promo.code },
      update: {},
      create: {
        id: promo.id,
        code: promo.code,
        discountPercentage: promo.discountPercentage,
        isActive: promo.isActive,
      },
    });
  }
  console.log(`  promo codes: ${PROMO_CODES.map((promo) => `${promo.code}${promo.isActive ? '' : ' (inactive)'}`).join(', ')}`);

  for (const [index, product] of PRODUCTS.entries()) {
    const id = productId(index);

    const data: Prisma.ProductCreateInput = {
      id,
      title: product.title,
      description: product.description,
      price: product.price,
      rating: product.rating,
      images: imagesFor(index),
      stockQuantity: product.stock_quantity,
    };
    await prisma.product.upsert({ where: { id }, update: {}, create: data });
  }
  console.log(`  products: ${PRODUCTS.length} ensured`);

  console.log('\nDemo credentials:');
  console.log(`  admin:    ${adminEmail} / ${adminPassword}`);
  console.log(`  customer: ${customerEmail} / ${customerPassword}`);
  console.log('  promo:    SAVE10 (10% off)');
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
