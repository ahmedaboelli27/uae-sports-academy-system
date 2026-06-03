import { z } from 'zod';

export const createProgramSchema = z.object({
  programCode: z.string().optional(),

  sportId: z.string().optional().nullable(),

  name: z.string().min(1),
  nameAr: z.string().optional().nullable(),
  slug: z.string().optional(),

  shortDescription: z.string().optional().nullable(),
  description: z.string().optional().nullable(),

  sportType: z.string().optional().nullable(),
  level: z.string().optional().nullable(),
  ageGroup: z.string().optional().nullable(),
  enrollmentStatus: z.string().optional().nullable(),

  ageGroupMin: z.number().int().optional().nullable(),
  ageGroupMax: z.number().int().optional().nullable(),
  minAge: z.number().int().optional().nullable(),
  maxAge: z.number().int().optional().nullable(),

  priceMonthly: z.number().nonnegative().optional(),
  monthlyPrice: z.number().nonnegative().optional(),

  currency: z.string().default('AED'),
  capacity: z.number().int().positive().default(20),

  durationWeeks: z.number().int().optional().nullable(),
  sessionsPerWeek: z.number().int().optional().nullable(),
  sessionDurationMinutes: z.number().int().optional().nullable(),

  objectives: z.array(z.string()).optional(),
  requirements: z.array(z.string()).optional(),

  coverImageUrl: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),

  rating: z.number().optional().nullable(),
  attendanceAverage: z.number().optional().nullable(),

  status: z.enum(['ACTIVE', 'INACTIVE']).optional().default('ACTIVE'),
  branchIds: z.array(z.string()).optional(),
});

export const updateProgramSchema = createProgramSchema.partial();
