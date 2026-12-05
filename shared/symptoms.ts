import { z } from 'zod';

export const SYMPTOM_TYPES = [
  'Headache',
  'Fatigue',
  'Nausea',
  'Body pain',
  'Dizziness',
  'Other',
] as const;
export const patientIdSchema = z
  .string()
  .trim()
  .min(1, 'Patient ID is required.')
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Patient ID can contain letters, numbers, underscores, and hyphens.');

export const createSymptomSchema = z
  .object({
    patientId: patientIdSchema,
    symptom: z.enum(SYMPTOM_TYPES).default('Other'),
    description: z
      .string()
      .trim()
      .min(1, 'Tell us a little about your symptom.')
      .max(1000, 'Use 1,000 characters or fewer.'),
    severity: z
      .number()
      .int('Severity must be a whole number.')
      .min(1, 'Severity must be between 1 and 10.')
      .max(10, 'Severity must be between 1 and 10.'),
    timestamp: z.iso.datetime({ offset: true }).optional(),
  })
  .strict();

export type CreateSymptom = z.input<typeof createSymptomSchema>;
export type ValidatedSymptom = z.output<typeof createSymptomSchema>;
export type SymptomType = (typeof SYMPTOM_TYPES)[number];
export interface SymptomLog {
  id: string;
  patientId: string;
  symptom: SymptomType;
  description: string;
  severity: number;
  timestamp: string;
}
export interface TrendDay {
  date: string;
  averageSeverity: number | null;
  count: number;
}
export interface ApiError {
  error: { code: string; message: string; fields?: Record<string, string> };
}
export const DEMO_PATIENT_ID = 'patient-demo-ravi-001';
