import { z } from 'zod';
import { calculateAge } from './analytics';

export const MIN_AGE = 18;

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'E-mail é obrigatório').email('E-mail inválido').max(255, 'E-mail deve ter no máximo 255 caracteres'),
  password: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres').max(100, 'Senha deve ter no máximo 100 caracteres'),
});

export const birthDateSchema = z
  .string()
  .min(1, 'Data de nascimento é obrigatória')
  .refine((d) => !Number.isNaN(Date.parse(d)), 'Data inválida')
  .refine((d) => calculateAge(d) >= MIN_AGE, `O NutriFit é destinado a maiores de ${MIN_AGE} anos`)
  .refine((d) => calculateAge(d) <= 120, 'Idade deve ser no máximo 120 anos');

export const registerSchema = loginSchema.extend({
  fullName: z.string().trim().min(2, 'Nome deve ter no mínimo 2 caracteres').max(100, 'Nome deve ter no máximo 100 caracteres'),
  birthDate: birthDateSchema,
  consents: z.object({
    terms: z.literal(true, { errorMap: () => ({ message: 'É necessário aceitar os termos de uso e a política de privacidade' }) }),
    health_data: z.literal(true, { errorMap: () => ({ message: 'O consentimento para dados de saúde é necessário para usar o NutriFit' }) }),
    ai_processing: z.boolean(),
  }),
});

export const goalsSchema = z.object({
  dailyCalories: z.number({ invalid_type_error: 'Informe um número' }).int().min(800, 'Mínimo de 800 kcal').max(6000, 'Máximo de 6000 kcal'),
  dailyProtein: z.number({ invalid_type_error: 'Informe um número' }).min(10, 'Mínimo de 10 g').max(400, 'Máximo de 400 g'),
  dailyCarbs: z.number({ invalid_type_error: 'Informe um número' }).min(0).max(900, 'Máximo de 900 g'),
  dailyFat: z.number({ invalid_type_error: 'Informe um número' }).min(10, 'Mínimo de 10 g').max(300, 'Máximo de 300 g'),
  dailyWater: z.number({ invalid_type_error: 'Informe um número' }).int().min(500, 'Mínimo de 500 ml').max(8000, 'Máximo de 8000 ml'),
  weeklyExercise: z.number({ invalid_type_error: 'Informe um número' }).int().min(0).max(3000),
  weightGoal: z.enum(['lose', 'maintain', 'gain']),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Nome deve ter no mínimo 2 caracteres').max(100, 'Nome deve ter no máximo 100 caracteres'),
  birthDate: birthDateSchema,
  gender: z.enum(['male', 'female', 'other'], { errorMap: () => ({ message: 'Selecione uma opção' }) }),
  height: z.number({ invalid_type_error: 'Altura deve ser um número' }).min(50, 'Altura mínima é 50 cm').max(300, 'Altura máxima é 300 cm'),
  targetWeight: z.number({ invalid_type_error: 'Peso deve ser um número' }).min(20, 'Peso mínimo é 20 kg').max(500, 'Peso máximo é 500 kg'),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'very', 'extra'], { errorMap: () => ({ message: 'Selecione um nível de atividade' }) }),
});

export const profileUpdateSchema = profileSchema.extend({ goals: goalsSchema.optional() });

const localDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/, 'Data/hora inválida');
export const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida');

export const mealSchema = z.object({
  mealType: z.enum(['Café da manhã', 'Almoço', 'Jantar', 'Lanche']),
  name: z.string().trim().min(1, 'Informe o nome').max(200),
  calories: z.number().min(0).max(10000),
  protein: z.number().min(0).max(1000),
  carbs: z.number().min(0).max(2000),
  fat: z.number().min(0).max(1000),
  fiber: z.number().min(0).max(500).default(0),
  grams: z.number().min(0).max(5000).nullable().optional(),
  portions: z.number().min(0.1).max(50).default(1),
  foodId: z.string().max(64).nullable().optional(),
  source: z.enum(['manual', 'search', 'recipe', 'photo', 'ai']).default('manual'),
  consumedAt: localDateTime,
});

export const activitySchema = z.object({
  activityType: z.string().trim().min(1, 'Informe a atividade').max(100),
  durationMin: z.number().int().min(1, 'Duração mínima de 1 minuto').max(1440),
  caloriesBurned: z.number().min(0).max(10000),
  intensity: z.enum(['low', 'moderate', 'high']),
  notes: z.string().max(500).nullable().optional(),
  performedAt: localDateTime,
});

export const dailyLogSchema = z.object({
  weight: z.number().min(20).max(500).nullable().optional(),
  waterIntake: z.number().int().min(0).max(10000).optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export const notificationSettingsSchema = z.object({
  enabled: z.boolean(),
  water: z.boolean(),
  meals: z.boolean(),
  protein: z.boolean(),
  comeback: z.boolean(),
  weekly: z.boolean(),
  quietStart: z.number().int().min(0).max(23),
  quietEnd: z.number().int().min(0).max(23),
  maxPerDay: z.number().int().min(0).max(10),
});

export const chatMessageSchema = z.object({ message: z.string().trim().min(1, 'Digite uma mensagem').max(1000, 'Mensagem muito longa') });

export type LoginFormData = z.infer<typeof loginSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;
export type ProfileFormData = z.infer<typeof profileSchema>;
export type GoalsFormData = z.infer<typeof goalsSchema>;
