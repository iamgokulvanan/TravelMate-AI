import { z } from 'zod'
export const loginSchema = z.object({ email: z.string().email('Enter a valid email'), password: z.string().min(8, 'Min 8 characters'), remember: z.boolean().optional() })
export const registerSchema = z.object({ name: z.string().min(2,'Name required'), email: z.string().email(), password: z.string().min(8), confirm: z.string() })
  .refine(d => d.password === d.confirm, { path: ['confirm'], message: 'Passwords do not match' })
export type LoginForm = z.infer<typeof loginSchema>
export type RegisterForm = z.infer<typeof registerSchema>
