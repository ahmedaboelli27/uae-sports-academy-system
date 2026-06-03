import { z } from 'zod';

export const createBranchSchema = z.object({
  branchCode: z.string().optional(),
  name: z.string().min(1),
  nameAr: z.string().optional().nullable(),
  city: z.string().min(1),
  emirate: z.string().min(1),
  area: z.string().optional().nullable(),
  address: z.string().min(1),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().nullable(),

  type: z.string().optional().nullable(),
  managerName: z.string().optional().nullable(),
  managerPhone: z.string().optional().nullable(),
  capacity: z.number().int().optional().nullable(),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  description: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  rating: z.number().optional().nullable(),
  utilizationRate: z.number().optional().nullable(),

  status: z.enum(['ACTIVE', 'INACTIVE', 'COMING_SOON']).optional().default('ACTIVE'),
});

export const updateBranchSchema = createBranchSchema.partial();
