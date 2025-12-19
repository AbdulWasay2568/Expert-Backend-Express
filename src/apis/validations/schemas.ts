import { z } from 'zod';

export const createUserSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email format').trim().toLowerCase(),
    name: z.string().min(2, 'Name must be at least 2 characters').trim(),
  }),
});

export const updateUserSchema = z.object({
  params: z.object({
    id: z.string().transform(Number).pipe(z.number().int().positive()),
  }),
  body: z.object({
    email: z.string().email('Invalid email format').trim().toLowerCase().optional(),
    name: z.string().min(2, 'Name must be at least 2 characters').trim().optional(),
  }),
});

export const getUserByIdSchema = z.object({
  params: z.object({
    id: z.string().transform(Number).pipe(z.number().int().positive()),
  }),
});

export const deleteUserSchema = z.object({
  params: z.object({
    id: z.string().transform(Number).pipe(z.number().int().positive()),
  }),
});

