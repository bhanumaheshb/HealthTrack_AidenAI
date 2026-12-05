import { z } from 'zod';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email('Enter a valid email address.');
export const passwordSchema = z
  .string()
  .min(12, 'Use at least 12 characters.')
  .max(128, 'Use 128 characters or fewer.');
export const nameSchema = z
  .string()
  .trim()
  .min(2, 'Enter your full name.')
  .max(80, 'Use 80 characters or fewer.');
export const registerSchema = z
  .object({ name: nameSchema, email: emailSchema, password: passwordSchema })
  .strict();
export const loginSchema = z
  .object({ email: emailSchema, password: z.string().min(1, 'Enter your password.').max(128) })
  .strict();
export const profileSchema = z
  .object({
    name: nameSchema,
    phone: z
      .string()
      .trim()
      .max(24)
      .regex(/^[+\d\s().-]*$/, 'Enter a valid phone number.')
      .refine(
        (value) => !value || value.replace(/\D/g, '').length >= 7,
        'Enter a valid phone number.',
      ),
    dateOfBirth: z
      .union([z.literal(''), z.iso.date({ error: 'Choose a valid date.' })])
      .refine((value) => {
        if (!value) return true;
        const today = new Date().toISOString().slice(0, 10);
        const earliest = new Date();
        earliest.setUTCFullYear(earliest.getUTCFullYear() - 130);
        return value <= today && value >= earliest.toISOString().slice(0, 10);
      }, 'Choose a date within the last 130 years, up to today.'),
  })
  .strict();
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(128),
    newPassword: passwordSchema,
  })
  .strict()
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: 'Choose a password different from your current one.',
    path: ['newPassword'],
  });

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  createdAt: string;
}
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('');

// Public credentials for the explicitly seeded, fictional local demonstration account.
export const DEMO_ACCOUNT = { email: 'ravi.kiran@healthtrack.demo', password: 'HealthTrack!2026' };
