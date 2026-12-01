/*
  # Initial Schema Setup for Nutrition Health Tracking System

  1. New Tables
    - users
      - Stores user profile information
      - Contains basic health metrics and preferences
    
    - daily_logs
      - Tracks daily nutrition and activity data
      - Links to users table
    
    - meals
      - Records individual meal entries
      - Links to daily_logs table
    
    - food_items
      - Stores nutritional information for foods
      - Used as reference for meal tracking
    
    - activity_logs
      - Records physical activities and exercises
      - Links to daily_logs table

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to access their own data
*/

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT auth.uid(),
  email text UNIQUE NOT NULL,
  full_name text,
  birth_date date,
  gender text,
  height numeric(5,2),
  target_weight numeric(5,2),
  activity_level text,
  dietary_preferences jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Daily logs table
CREATE TABLE IF NOT EXISTS daily_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) NOT NULL,
  date date NOT NULL,
  weight numeric(5,2),
  total_calories integer,
  total_protein numeric(6,2),
  total_carbs numeric(6,2),
  total_fat numeric(6,2),
  water_intake numeric(6,2),
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, date)
);

-- Meals table
CREATE TABLE IF NOT EXISTS meals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_log_id uuid REFERENCES daily_logs(id) NOT NULL,
  meal_type text NOT NULL,
  name text NOT NULL,
  calories integer,
  protein numeric(6,2),
  carbs numeric(6,2),
  fat numeric(6,2),
  portions numeric(4,2),
  time_consumed timestamptz,
  created_at timestamptz DEFAULT now()
);

-- Food items reference table
CREATE TABLE IF NOT EXISTS food_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  serving_size text NOT NULL,
  calories integer,
  protein numeric(6,2),
  carbs numeric(6,2),
  fat numeric(6,2),
  fiber numeric(6,2),
  source text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Activity logs table
CREATE TABLE IF NOT EXISTS activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_log_id uuid REFERENCES daily_logs(id) NOT NULL,
  activity_type text NOT NULL,
  duration interval,
  calories_burned integer,
  intensity text,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE food_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can read own data"
  ON users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own data"
  ON users
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can read own daily logs"
  ON daily_logs
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own daily logs"
  ON daily_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own daily logs"
  ON daily_logs
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can read own meals"
  ON meals
  FOR ALL
  TO authenticated
  USING (daily_log_id IN (
    SELECT id FROM daily_logs WHERE user_id = auth.uid()
  ));

CREATE POLICY "Food items are readable by all authenticated users"
  ON food_items
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can read own activity logs"
  ON activity_logs
  FOR ALL
  TO authenticated
  USING (daily_log_id IN (
    SELECT id FROM daily_logs WHERE user_id = auth.uid()
  ));

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_daily_logs_user_date ON daily_logs(user_id, date);
CREATE INDEX IF NOT EXISTS idx_meals_daily_log ON meals(daily_log_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_daily_log ON activity_logs(daily_log_id);