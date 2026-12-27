import { FarmerApprovalStatus, Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { prisma } from '../../lib/prisma.js';
import type { CreateFarmerProfileInput, RejectFarmerProfileInput } from './farmers.schema.js';

export interface FarmerProfileDto {
  id: string;
  userId: string;
  farmName: string;
  bio: string | null;
  district: string;
  payoutAccountDetails: string | null;
  status: FarmerApprovalStatus;
  rejectionReason: string | null;
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PendingFarmerProfileDto extends FarmerProfileDto {
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
  };
}

const PROFILE_SELECT = {
  id: true,
  userId: true,
  farmName: true,
  bio: true,
  district: true,
  payoutAccountDetails: true,
  status: true,
  rejectionReason: true,
  isVerified: true,
  createdAt: true,
  updatedAt: true,
} as const;

function mapPrismaError(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      throw AppError.conflict('Farmer profile already exists for this user');
    }
    if (err.code === 'P2025') {
      throw AppError.notFound('Farmer profile not found');
    }
  }
  throw err;
}

export async function createOwnFarmerProfile(
  userId: string,
  input: CreateFarmerProfileInput,
): Promise<FarmerProfileDto> {
  try {
    return await prisma.farmerProfile.create({
      data: {
        userId,
        farmName: input.farmName,
        district: input.district,
        ...(input.bio !== undefined ? { bio: input.bio } : {}),
        ...(input.payoutAccountDetails !== undefined
          ? { payoutAccountDetails: input.payoutAccountDetails }
          : {}),
        status: FarmerApprovalStatus.PENDING,
        isVerified: false,
      },
      select: PROFILE_SELECT,
    });
  } catch (err: unknown) {
    mapPrismaError(err);
  }
}

export async function getOwnFarmerProfile(userId: string): Promise<FarmerProfileDto> {
  const profile = await prisma.farmerProfile.findUnique({
    where: { userId },
    select: PROFILE_SELECT,
  });

  if (!profile) {
    throw AppError.notFound('Farmer profile not found');
  }

  return profile;
}

export async function listPendingFarmerProfiles(): Promise<PendingFarmerProfileDto[]> {
  return prisma.farmerProfile.findMany({
    where: { status: FarmerApprovalStatus.PENDING },
    orderBy: { createdAt: 'asc' },
    select: {
      ...PROFILE_SELECT,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
        },
      },
    },
  });
}

export async function approveFarmerProfile(id: string): Promise<FarmerProfileDto> {
  try {
    return await prisma.farmerProfile.update({
      where: { id },
      data: {
        status: FarmerApprovalStatus.APPROVED,
        isVerified: true,
        rejectionReason: null,
      },
      select: PROFILE_SELECT,
    });
  } catch (err: unknown) {
    mapPrismaError(err);
  }
}

export async function rejectFarmerProfile(
  id: string,
  input: RejectFarmerProfileInput,
): Promise<FarmerProfileDto> {
  try {
    return await prisma.farmerProfile.update({
      where: { id },
      data: {
        status: FarmerApprovalStatus.REJECTED,
        isVerified: false,
        rejectionReason: input.reason,
      },
      select: PROFILE_SELECT,
    });
  } catch (err: unknown) {
    mapPrismaError(err);
  }
}

export async function isApprovedFarmer(userId: string): Promise<boolean> {
  const profile = await prisma.farmerProfile.findUnique({
    where: { userId },
    select: { status: true, isVerified: true },
  });

  return Boolean(profile && profile.status === FarmerApprovalStatus.APPROVED && profile.isVerified);
}
