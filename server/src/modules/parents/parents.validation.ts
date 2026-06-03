import { z } from 'zod';

export const createParentSchema = z.object({
  userId: z.string().min(1).optional(),

  fullName: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional().nullable(),

  parentCode: z.string().optional(),
  status: z.string().optional().default('ACTIVE'),

  preferredContactMethod: z.string().optional().nullable(),

  emergencyContact: z.string().optional().nullable(),
  emergencyContactName: z.string().optional().nullable(),
  emergencyContactPhone: z.string().optional().nullable(),

  address: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  emirate: z.string().optional().nullable(),
});

export const updateParentSchema = createParentSchema.partial().omit({
  userId: true,
});
