import type { Timestamp } from 'firebase/firestore';

export const NUTRITION_SCHEMA_VERSION = 1;
export const NUTRITION_SETTINGS_ID = 'settings';
export const MAX_FOOD_ENTRIES = 60;
export const MAX_WATER_ML = 10000;

export type NutritionGoal = 'lose' | 'maintain' | 'gain';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

/** Energy and macronutrients; grams except `kcal`. */
export interface Macros {
	kcal: number;
	protein: number;
	carbs: number;
	fat: number;
}

/** One food in a meal. Planned foods (`eaten: false`) are what you mean to eat; eaten ones count. */
export interface FoodEntry extends Macros {
	id: string;
	meal: MealSlot;
	name: string;
	eaten: boolean;
	/** Set for foods that come from a diet plan: the food id in diet-plans.json and its portions. */
	foodId?: string;
	qty?: number;
}

/** `users/{uid}/nutrition/{YYYY-MM-DD}`: one day's meals and water. */
export interface NutritionDay {
	schemaVersion: number;
	date: string;
	foods: FoodEntry[];
	waterMl: number;
	updatedAt: Timestamp | null;
}

/** `users/{uid}/nutrition/settings`. */
export interface NutritionSettings {
	schemaVersion: number;
	goal: NutritionGoal;
	/** Diet plan being followed (diet-plans.json id) and the date its day 1 fell on. */
	activePlanId: string | null;
	planStartDate: string | null;
	updatedAt: Timestamp | null;
}

export interface NutritionTargets extends Macros {
	waterMl: number;
}
