import { scryptSync } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';
import {
  FarmerApprovalStatus,
  PrismaClient,
  ProductStatus,
  UserRole,
} from '../src/generated/prisma/client.js';

dotenv.config({ quiet: true });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });

function hashSeedPassword(password: string, salt: string): string {
  const derivedKey = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derivedKey}`;
}

interface SeedCity {
  name: string;
  nameBn: string;
  deliveryFee: string;
}

interface SeedCategory {
  name: string;
  nameBn: string;
  slug: string;
}

interface SeedProduct {
  id: string;
  imageId: string;
  farmerEmail: string;
  categorySlug: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  unitPrice: string;
  unit: string;
  stockQuantity: string;
  shelfLifeDays: number;
  discountPercent?: number;
  discountDaysFromNow?: number;
  isFeatured?: boolean;
  cityNames: readonly string[];
}

const CITIES: readonly SeedCity[] = [
  { name: 'Dhaka', nameBn: 'ঢাকা', deliveryFee: '60.00' },
  { name: 'Rajshahi', nameBn: 'রাজশাহী', deliveryFee: '80.00' },
  { name: 'Chattogram', nameBn: 'চট্টগ্রাম', deliveryFee: '90.00' },
];

const CATEGORIES: readonly SeedCategory[] = [
  { name: 'Vegetables', nameBn: 'শাকসবজি', slug: 'vegetables' },
  { name: 'Fruits', nameBn: 'ফলমূল', slug: 'fruits' },
  { name: 'Rice & Grains', nameBn: 'চাল ও শস্য', slug: 'rice-grains' },
  { name: 'Spices & Herbs', nameBn: 'মসলা ও ভেষজ', slug: 'spices-herbs' },
  { name: 'Dairy & Honey', nameBn: 'দুধ ও মধু', slug: 'dairy-honey' },
];

const FARMER_1_EMAIL = 'farmer1@greenharvest.demo';
const FARMER_2_EMAIL = 'farmer2@greenharvest.demo';
const CONSUMER_EMAIL = 'consumer@greenharvest.demo';
const DEMO_ADMIN_EMAIL = 'demo-admin@greenharvest.demo';

const PRODUCTS: readonly SeedProduct[] = [
  {
    id: 'seed-product-01',
    imageId: 'seed-product-image-01',
    farmerEmail: FARMER_1_EMAIL,
    categorySlug: 'fruits',
    title: 'Rajshahi Himsagar Mango',
    titleBn: 'রাজশাহীর হিমসাগর আম',
    description: 'Naturally ripened, chemical-free Himsagar mangoes harvested in Rajshahi.',
    descriptionBn: 'রাজশাহী থেকে সংগৃহীত প্রাকৃতিকভাবে পাকা ও ফরমালিনমুক্ত হিমসাগর আম।',
    unitPrice: '180.00',
    unit: 'kg',
    stockQuantity: '120.000',
    shelfLifeDays: 7,
    discountPercent: 15,
    discountDaysFromNow: 7,
    isFeatured: true,
    cityNames: ['Dhaka', 'Rajshahi', 'Chattogram'],
  },
  {
    id: 'seed-product-02',
    imageId: 'seed-product-image-02',
    farmerEmail: FARMER_1_EMAIL,
    categorySlug: 'fruits',
    title: 'Dinajpur Litchi',
    titleBn: 'দিনাজপুরের লিচু',
    description: 'Juicy orchard-fresh litchis packed at dawn.',
    descriptionBn: 'বাগান থেকে ভোরে সংগ্রহ করা রসালো ও টাটকা লিচু।',
    unitPrice: '320.00',
    unit: 'kg',
    stockQuantity: '65.000',
    shelfLifeDays: 4,
    discountPercent: 10,
    discountDaysFromNow: 5,
    isFeatured: true,
    cityNames: ['Dhaka', 'Rajshahi'],
  },
  {
    id: 'seed-product-03',
    imageId: 'seed-product-image-03',
    farmerEmail: FARMER_1_EMAIL,
    categorySlug: 'vegetables',
    title: 'Organic Red Spinach (Lal Shak)',
    titleBn: 'অর্গানিক লাল শাক',
    description: 'Freshly harvested tender red spinach bundles.',
    descriptionBn: 'সদ্য তোলা কচি ও তাজা অর্গানিক লাল শাকের আঁটি।',
    unitPrice: '35.00',
    unit: 'bundle',
    stockQuantity: '90.000',
    shelfLifeDays: 3,
    cityNames: ['Dhaka', 'Rajshahi', 'Chattogram'],
  },
  {
    id: 'seed-product-04',
    imageId: 'seed-product-image-04',
    farmerEmail: FARMER_1_EMAIL,
    categorySlug: 'vegetables',
    title: 'Deshi Vine Tomatoes',
    titleBn: 'দেশি টমেটো',
    description: 'Sun-ripened local tomatoes ideal for curries and salads.',
    descriptionBn: 'তরকারি ও সালাদের জন্য উপযুক্ত রোদে পাকা দেশি টমেটো।',
    unitPrice: '75.00',
    unit: 'kg',
    stockQuantity: '150.000',
    shelfLifeDays: 6,
    discountPercent: 20,
    discountDaysFromNow: 4,
    cityNames: ['Dhaka', 'Rajshahi', 'Chattogram'],
  },
  {
    id: 'seed-product-05',
    imageId: 'seed-product-image-05',
    farmerEmail: FARMER_1_EMAIL,
    categorySlug: 'rice-grains',
    title: 'Chinigura Aromatic Rice',
    titleBn: 'চিনিগুঁড়া সুগন্ধি চাল',
    description: 'Premium aged aromatic Chinigura rice for polao and payesh.',
    descriptionBn: 'পোলাও ও পায়েসের জন্য সেরা মানের সুগন্ধি চিনিগুঁড়া চাল।',
    unitPrice: '155.00',
    unit: 'kg',
    stockQuantity: '300.000',
    shelfLifeDays: 180,
    isFeatured: true,
    cityNames: ['Dhaka', 'Rajshahi', 'Chattogram'],
  },
  {
    id: 'seed-product-06',
    imageId: 'seed-product-image-06',
    farmerEmail: FARMER_1_EMAIL,
    categorySlug: 'spices-herbs',
    title: 'Fresh Green Chili',
    titleBn: 'টাটকা কাঁচা মরিচ',
    description: 'Crisp, aromatic farm-picked green chilies.',
    descriptionBn: 'ক্ষেত থেকে তোলা ঝাল ও সুগন্ধি টাটকা কাঁচা মরিচ।',
    unitPrice: '140.00',
    unit: 'kg',
    stockQuantity: '50.000',
    shelfLifeDays: 5,
    cityNames: ['Dhaka', 'Rajshahi', 'Chattogram'],
  },
  {
    id: 'seed-product-07',
    imageId: 'seed-product-image-07',
    farmerEmail: FARMER_2_EMAIL,
    categorySlug: 'vegetables',
    title: 'Bogura New Potato',
    titleBn: 'বগুড়ার নতুন আলু',
    description: 'Thin-skinned, earthy new potatoes harvested in Bogura.',
    descriptionBn: 'বগুড়া থেকে সংগৃহীত পাতলা খোসার সুস্বাদু নতুন আলু।',
    unitPrice: '55.00',
    unit: 'kg',
    stockQuantity: '250.000',
    shelfLifeDays: 21,
    cityNames: ['Dhaka', 'Rajshahi', 'Chattogram'],
  },
  {
    id: 'seed-product-08',
    imageId: 'seed-product-image-08',
    farmerEmail: FARMER_2_EMAIL,
    categorySlug: 'vegetables',
    title: 'Tender Bottle Gourd (Lau)',
    titleBn: 'কচি লাউ',
    description: 'Fresh, tender farm-grown bottle gourd.',
    descriptionBn: 'ক্ষেতের তাজা ও কচি লাউ।',
    unitPrice: '65.00',
    unit: 'piece',
    stockQuantity: '80.000',
    shelfLifeDays: 7,
    cityNames: ['Dhaka', 'Chattogram'],
  },
  {
    id: 'seed-product-09',
    imageId: 'seed-product-image-09',
    farmerEmail: FARMER_2_EMAIL,
    categorySlug: 'rice-grains',
    title: 'Deshi Red Lentils (Moshur Dal)',
    titleBn: 'দেশি মসুর ডাল',
    description: 'Unpolished small-grain local red lentils.',
    descriptionBn: 'পলিশবিহীন ছোট দানার খাঁটি দেশি মসুর ডাল।',
    unitPrice: '145.00',
    unit: 'kg',
    stockQuantity: '200.000',
    shelfLifeDays: 180,
    cityNames: ['Dhaka', 'Rajshahi', 'Chattogram'],
  },
  {
    id: 'seed-product-10',
    imageId: 'seed-product-image-10',
    farmerEmail: FARMER_2_EMAIL,
    categorySlug: 'spices-herbs',
    title: 'Raw Turmeric Root',
    titleBn: 'কাঁচা হলুদ',
    description: 'Freshly dug high-curcumin raw turmeric roots.',
    descriptionBn: 'সদ্য তোলা খাঁটি ও সুগন্ধি কাঁচা হলুদ।',
    unitPrice: '130.00',
    unit: 'kg',
    stockQuantity: '70.000',
    shelfLifeDays: 14,
    cityNames: ['Dhaka', 'Rajshahi', 'Chattogram'],
  },
  {
    id: 'seed-product-11',
    imageId: 'seed-product-image-11',
    farmerEmail: FARMER_2_EMAIL,
    categorySlug: 'dairy-honey',
    title: 'Sundarban Raw Mustard Honey',
    titleBn: 'সুন্দরবনের খাঁটি সরিষা ফুলের মধু',
    description: 'Unfiltered raw honey collected directly from beekeepers.',
    descriptionBn: 'মৌয়ালদের কাছ থেকে সরাসরি সংগৃহীত খাঁটি প্রাকৃতিক মধু।',
    unitPrice: '650.00',
    unit: 'kg',
    stockQuantity: '45.000',
    shelfLifeDays: 365,
    discountPercent: 12,
    discountDaysFromNow: 14,
    isFeatured: true,
    cityNames: ['Dhaka', 'Rajshahi', 'Chattogram'],
  },
  {
    id: 'seed-product-12',
    imageId: 'seed-product-image-12',
    farmerEmail: FARMER_2_EMAIL,
    categorySlug: 'dairy-honey',
    title: 'Farm Fresh Cow Milk',
    titleBn: 'খামারের তাজা গরুর দুধ',
    description: 'Chilled, unadulterated morning-milked cow milk.',
    descriptionBn: 'সকালে দোহন করা ভেজালমুক্ত তাজা গরুর দুধ।',
    unitPrice: '95.00',
    unit: 'litre',
    stockQuantity: '60.000',
    shelfLifeDays: 2,
    cityNames: ['Dhaka', 'Chattogram'],
  },
];

export async function seedDatabase(prisma: PrismaClient): Promise<void> {
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim();
  if (!adminEmail) {
    throw new Error('SEED_ADMIN_EMAIL environment variable is required to run the seed.');
  }
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim() || 'ChangeMe123!';

  const cityByName = new Map<string, string>();
  for (const city of CITIES) {
    const record = await prisma.city.upsert({
      where: { name: city.name },
      update: {
        nameBn: city.nameBn,
        deliveryFee: city.deliveryFee,
        isActive: true,
      },
      create: {
        name: city.name,
        nameBn: city.nameBn,
        deliveryFee: city.deliveryFee,
        isActive: true,
      },
    });
    cityByName.set(record.name, record.id);
  }

  const categoryBySlug = new Map<string, string>();
  for (const category of CATEGORIES) {
    const record = await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        nameBn: category.nameBn,
      },
      create: {
        name: category.name,
        nameBn: category.nameBn,
        slug: category.slug,
      },
    });
    categoryBySlug.set(record.slug, record.id);
  }

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: 'Green Harvest Admin',
      role: UserRole.ADMIN,
      isActive: true,
    },
    create: {
      email: adminEmail,
      phone: '+8801700000001',
      passwordHash: hashSeedPassword(adminPassword, 'seed-admin-salt'),
      name: 'Green Harvest Admin',
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: DEMO_ADMIN_EMAIL },
    update: {
      name: 'Demo Admin (Read-Only)',
      role: UserRole.ADMIN,
      isActive: true,
    },
    create: {
      email: DEMO_ADMIN_EMAIL,
      phone: '+8801700000005',
      passwordHash: hashSeedPassword('DemoAdmin123!', 'seed-demo-admin-salt'),
      name: 'Demo Admin (Read-Only)',
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  const farmer1 = await prisma.user.upsert({
    where: { email: FARMER_1_EMAIL },
    update: {
      name: 'Karim Uddin',
      role: UserRole.FARMER,
      isActive: true,
    },
    create: {
      email: FARMER_1_EMAIL,
      phone: '+8801700000002',
      passwordHash: hashSeedPassword('FarmerDemo123!', 'seed-farmer-1-salt'),
      name: 'Karim Uddin',
      role: UserRole.FARMER,
      isActive: true,
    },
  });

  await prisma.farmerProfile.upsert({
    where: { userId: farmer1.id },
    update: {
      farmName: 'Padma Fresh Farms',
      bio: 'Family-run orchard and vegetable farm in Rajshahi.',
      district: 'Rajshahi',
      payoutAccountDetails: 'bKash: 01700000002',
      status: FarmerApprovalStatus.APPROVED,
      isVerified: true,
    },
    create: {
      userId: farmer1.id,
      farmName: 'Padma Fresh Farms',
      bio: 'Family-run orchard and vegetable farm in Rajshahi.',
      district: 'Rajshahi',
      payoutAccountDetails: 'bKash: 01700000002',
      status: FarmerApprovalStatus.APPROVED,
      isVerified: true,
    },
  });

  const farmer2 = await prisma.user.upsert({
    where: { email: FARMER_2_EMAIL },
    update: {
      name: 'Salma Begum',
      role: UserRole.FARMER,
      isActive: true,
    },
    create: {
      email: FARMER_2_EMAIL,
      phone: '+8801700000003',
      passwordHash: hashSeedPassword('FarmerDemo123!', 'seed-farmer-2-salt'),
      name: 'Salma Begum',
      role: UserRole.FARMER,
      isActive: true,
    },
  });

  await prisma.farmerProfile.upsert({
    where: { userId: farmer2.id },
    update: {
      farmName: 'Bogura Agro Collective',
      bio: 'Sustainable vegetables, lentils, dairy, and raw honey.',
      district: 'Bogura',
      payoutAccountDetails: 'bKash: 01700000003',
      status: FarmerApprovalStatus.APPROVED,
      isVerified: true,
    },
    create: {
      userId: farmer2.id,
      farmName: 'Bogura Agro Collective',
      bio: 'Sustainable vegetables, lentils, dairy, and raw honey.',
      district: 'Bogura',
      payoutAccountDetails: 'bKash: 01700000003',
      status: FarmerApprovalStatus.APPROVED,
      isVerified: true,
    },
  });

  const consumer = await prisma.user.upsert({
    where: { email: CONSUMER_EMAIL },
    update: {
      name: 'Nusrat Jahan',
      role: UserRole.CONSUMER,
      isActive: true,
    },
    create: {
      email: CONSUMER_EMAIL,
      phone: '+8801700000004',
      passwordHash: hashSeedPassword('ConsumerDemo123!', 'seed-consumer-salt'),
      name: 'Nusrat Jahan',
      role: UserRole.CONSUMER,
      isActive: true,
    },
  });

  const dhakaId = cityByName.get('Dhaka');
  if (!dhakaId) {
    throw new Error('Dhaka city was not seeded.');
  }

  await prisma.address.upsert({
    where: { id: 'seed-address-consumer-dhaka' },
    update: {
      userId: consumer.id,
      cityId: dhakaId,
      recipientName: 'Nusrat Jahan',
      phone: '+8801700000004',
      streetAddress: 'House 14, Road 7, Dhanmondi',
      area: 'Dhanmondi',
      isDefault: true,
    },
    create: {
      id: 'seed-address-consumer-dhaka',
      userId: consumer.id,
      cityId: dhakaId,
      recipientName: 'Nusrat Jahan',
      phone: '+8801700000004',
      streetAddress: 'House 14, Road 7, Dhanmondi',
      area: 'Dhanmondi',
      isDefault: true,
    },
  });

  const farmerIdByEmail = new Map<string, string>([
    [FARMER_1_EMAIL, farmer1.id],
    [FARMER_2_EMAIL, farmer2.id],
  ]);

  const harvestDate = new Date();
  harvestDate.setUTCHours(0, 0, 0, 0);

  for (const item of PRODUCTS) {
    const farmerId = farmerIdByEmail.get(item.farmerEmail);
    const categoryId = categoryBySlug.get(item.categorySlug);

    if (!farmerId || !categoryId) {
      throw new Error(`Missing farmer or category reference for product ${item.id}`);
    }

    const discountPercent = item.discountPercent ?? null;
    const discountEndsAt =
      item.discountPercent !== undefined && item.discountDaysFromNow !== undefined
        ? new Date(harvestDate.getTime() + item.discountDaysFromNow * 24 * 60 * 60 * 1000)
        : null;
    const isFeatured = item.isFeatured ?? false;

    await prisma.product.upsert({
      where: { id: item.id },
      update: {
        farmerId,
        categoryId,
        title: item.title,
        titleBn: item.titleBn,
        description: item.description,
        descriptionBn: item.descriptionBn,
        unitPrice: item.unitPrice,
        unit: item.unit,
        stockQuantity: item.stockQuantity,
        harvestDate,
        shelfLifeDays: item.shelfLifeDays,
        discountPercent,
        discountEndsAt,
        isFeatured,
        status: ProductStatus.APPROVED,
      },
      create: {
        id: item.id,
        farmerId,
        categoryId,
        title: item.title,
        titleBn: item.titleBn,
        description: item.description,
        descriptionBn: item.descriptionBn,
        unitPrice: item.unitPrice,
        unit: item.unit,
        stockQuantity: item.stockQuantity,
        harvestDate,
        shelfLifeDays: item.shelfLifeDays,
        discountPercent,
        discountEndsAt,
        isFeatured,
        status: ProductStatus.APPROVED,
      },
    });

    await prisma.productImage.upsert({
      where: { id: item.imageId },
      update: {
        productId: item.id,
        url: `/images/products/${item.id}.webp`,
        publicId: `green-harvest/seed/${item.id}`,
        sortOrder: 0,
        isPrimary: true,
      },
      create: {
        id: item.imageId,
        productId: item.id,
        url: `/images/products/${item.id}.webp`,
        publicId: `green-harvest/seed/${item.id}`,
        sortOrder: 0,
        isPrimary: true,
      },
    });

    for (const cityName of item.cityNames) {
      const cityId = cityByName.get(cityName);
      if (!cityId) {
        throw new Error(`Missing city ${cityName} for product ${item.id}`);
      }
      await prisma.productCity.upsert({
        where: {
          productId_cityId: {
            productId: item.id,
            cityId,
          },
        },
        update: {},
        create: {
          productId: item.id,
          cityId,
        },
      });
    }
  }
}

async function main(): Promise<void> {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DIRECT_URL or DATABASE_URL must be set to run the seed.');
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    await seedDatabase(prisma);
    console.log('Seed completed successfully.');
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  main().catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
}
