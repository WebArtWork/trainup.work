import { Macros, MealSlot, NutritionGoal, NutritionTargets } from './nutrition.interface';

export const MEAL_SLOTS: { value: MealSlot; label: string; icon: string }[] = [
	{ value: 'breakfast', label: 'Сніданок', icon: 'breakfast_dining' },
	{ value: 'lunch', label: 'Обід', icon: 'lunch_dining' },
	{ value: 'dinner', label: 'Вечеря', icon: 'dinner_dining' },
	{ value: 'snack', label: 'Перекуси', icon: 'cookie' },
];

export const NUTRITION_GOALS: { value: NutritionGoal; label: string }[] = [
	{ value: 'lose', label: 'Схуднути' },
	{ value: 'maintain', label: 'Тримати вагу' },
	{ value: 'gain', label: 'Набрати м’язи' },
];

/** Protein per kg of body weight (ISSN: 1.4–2.0 g/kg; higher while losing fat). */
const PROTEIN_G_PER_KG: Record<NutritionGoal, number> = { lose: 2, maintain: 1.6, gain: 1.8 };
const ENERGY_FACTOR: Record<NutritionGoal, number> = { lose: 0.85, maintain: 1, gain: 1.1 };
const FAT_G_PER_KG = 0.8;

/**
 * Rough daily targets from body weight and training days. The profile has no sex or body-fat data,
 * so maintenance energy is estimated per kg (about 28–33 kcal/kg for active adults) rather than
 * from a resting-energy equation. Training days get more carbohydrate and water.
 */
export function nutritionTargets(
	weightKg: number,
	daysPerWeek: number,
	goal: NutritionGoal,
	trainingDay: boolean,
): NutritionTargets {
	const perKg = daysPerWeek >= 5 ? 32 : daysPerWeek >= 3 ? 30 : 28;
	const kcal = round(weightKg * perKg * ENERGY_FACTOR[goal] + (trainingDay ? 150 : 0), 10);
	const protein = round(weightKg * PROTEIN_G_PER_KG[goal]);
	const fat = round(weightKg * FAT_G_PER_KG);
	const carbs = Math.max(round((kcal - protein * 4 - fat * 9) / 4), 0);
	const waterMl = round(weightKg * 35 + (trainingDay ? 500 : 0), 50);

	return { kcal, protein, carbs, fat, waterMl };
}

export function sumMacros(foods: Macros[]): Macros {
	return foods.reduce(
		(sum, food) => ({
			kcal: sum.kcal + food.kcal,
			protein: sum.protein + food.protein,
			carbs: sum.carbs + food.carbs,
			fat: sum.fat + food.fat,
		}),
		{ kcal: 0, protein: 0, carbs: 0, fat: 0 },
	);
}

/** Energy from macros (4/4/9 kcal per gram); used when a food has macros but no calories. */
export function kcalFromMacros(protein: number, carbs: number, fat: number): number {
	return Math.round(protein * 4 + carbs * 4 + fat * 9);
}

/** `YYYY-MM-DD` moved by whole days in the local calendar. */
export function shiftDate(date: string, days: number): string {
	const [year, month, day] = date.split('-').map(Number);
	const next = new Date(year, month - 1, day + days);

	return [
		next.getFullYear(),
		String(next.getMonth() + 1).padStart(2, '0'),
		String(next.getDate()).padStart(2, '0'),
	].join('-');
}

function round(value: number, step = 1): number {
	return Math.round(value / step) * step;
}
