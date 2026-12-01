export type MealType = 'Café da manhã' | 'Almoço' | 'Jantar' | 'Lanche';
export const MEAL_TYPES: MealType[] = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar'];

export type Gender = 'male' | 'female' | 'other';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very' | 'extra';
export type WeightGoal = 'lose' | 'maintain' | 'gain';
export type Intensity = 'low' | 'moderate' | 'high';

export type Goals = {
  dailyCalories: number;
  dailyProtein: number;
  dailyCarbs: number;
  dailyFat: number;
  dailyWater: number;
  weeklyExercise: number;
  weightGoal: WeightGoal;
};

export type User = {
  id: string;
  email: string;
  fullName: string;
  birthDate: string;
  gender: Gender;
  height: number;
  targetWeight: number;
  activityLevel: ActivityLevel;
  goals: Goals;
  profileCompleted: boolean;
  createdAt: string;
};

export type ConsentType = 'terms' | 'health_data' | 'ai_processing';
export type Consents = Record<ConsentType, boolean>;

export type DailyLog = {
  date: string;
  weight: number | null;
  waterIntake: number;
  notes?: string | null;
};

export type MealSource = 'manual' | 'search' | 'recipe' | 'photo' | 'ai';

export type Meal = {
  id: string;
  mealType: MealType;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  grams: number | null;
  portions: number;
  foodId?: string | null;
  source: MealSource;
  /** Data/hora local no formato yyyy-MM-ddTHH:mm:ss */
  consumedAt: string;
};

export type ActivityLog = {
  id: string;
  activityType: string;
  durationMin: number;
  caloriesBurned: number;
  intensity: Intensity;
  notes?: string | null;
  /** Data/hora local no formato yyyy-MM-ddTHH:mm:ss */
  performedAt: string;
};

export type FoodItem = {
  id: string;
  name: string;
  category: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  portionLabel: string;
  portionGrams: number;
  source: string;
};

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
};

export type AlertEvent = {
  id: string;
  type: AlertType;
  title: string;
  body: string;
  action?: string | null;
  createdAt: string;
  readAt?: string | null;
};

export type AlertType = 'water' | 'meal' | 'protein' | 'comeback' | 'weekly';

export type NotificationSettings = {
  enabled: boolean;
  water: boolean;
  meals: boolean;
  protein: boolean;
  comeback: boolean;
  weekly: boolean;
  quietStart: number;
  quietEnd: number;
  maxPerDay: number;
};

export type MealSuggestion = {
  name: string;
  mealType: MealType;
  description: string;
  items: { name: string; grams: number }[];
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type RecognizedItem = {
  label: string;
  grams: number;
  confidence: number;
  food: FoodItem | null;
};
