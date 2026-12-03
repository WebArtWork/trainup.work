import data from '../../../data/nutrition/diet-plans.json';
import { FoodEntry, Macros, MealSlot, NutritionGoal } from './nutrition.interface';
import { shiftDate, sumMacros } from './nutrition.util';

/**
 * Weekly meal plans by TrainUp's dietitians, shipped in `src/data/nutrition/diet-plans.json`.
 * The current ones are samples; plans from real dietitians will replace them.
 */
export type DietitianId = 'female' | 'male';

export interface Dietitian {
	id: DietitianId;
	title: string;
	bio: string;
}

/** One portion of a food; plan items multiply it by `qty`. */
export interface DietFood extends Macros {
	id: string;
	name: string;
	portion: string;
}

export interface DietPlanItem {
	food: string;
	qty: number;
}

export type DietPlanDay = Record<MealSlot, DietPlanItem[]>;

export interface DietPlan {
	id: string;
	dietitian: DietitianId;
	goal: NutritionGoal;
	title: string;
	summary: string;
	tips: string[];
	days: DietPlanDay[];
}

/** A plan item with its food and the macros for the planned amount. */
export interface DietPlanLine extends Macros {
	meal: MealSlot;
	food: DietFood;
	qty: number;
}

export const DIETITIANS = data.dietitians as Dietitian[];
export const DIET_FOODS = data.foods as DietFood[];
export const DIET_PLANS = data.plans as DietPlan[];

const FOODS_BY_ID = new Map(DIET_FOODS.map((food) => [food.id, food]));
const MEALS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function findDietPlan(id: string | null | undefined): DietPlan | undefined {
	return DIET_PLANS.find((plan) => plan.id === id);
}

export function findDietFood(id: string | null | undefined): DietFood | undefined {
	return id ? FOODS_BY_ID.get(id) : undefined;
}

export function findDietitian(id: DietitianId): Dietitian | undefined {
	return DIETITIANS.find((dietitian) => dietitian.id === id);
}

/** Every food of one plan day, in meal order, with macros for the planned amount. */
export function planDayLines(day: DietPlanDay): DietPlanLine[] {
	return MEALS.flatMap((meal) =>
		(day[meal] ?? []).flatMap((item) => {
			const food = FOODS_BY_ID.get(item.food);

			return food
				? [
						{
							meal,
							food,
							qty: item.qty,
							kcal: Math.round(food.kcal * item.qty),
							protein: round1(food.protein * item.qty),
							carbs: round1(food.carbs * item.qty),
							fat: round1(food.fat * item.qty),
						},
					]
				: [];
		}),
	);
}

/** Average daily energy and macros over the plan's days. */
export function planAverages(plan: DietPlan): Macros {
	const totals = plan.days.map((day) => sumMacros(planDayLines(day)));
	const sum = totals.reduce(
		(all, day) => ({
			kcal: all.kcal + day.kcal,
			protein: all.protein + day.protein,
			carbs: all.carbs + day.carbs,
			fat: all.fat + day.fat,
		}),
		{ kcal: 0, protein: 0, carbs: 0, fat: 0 },
	);
	const count = Math.max(totals.length, 1);

	return {
		kcal: Math.round(sum.kcal / count),
		protein: Math.round(sum.protein / count),
		carbs: Math.round(sum.carbs / count),
		fat: Math.round(sum.fat / count),
	};
}

/** Which plan day (0-based) falls on `date`; the plan repeats weekly. Null before the start. */
export function planDayIndex(plan: DietPlan, startDate: string, date: string): number | null {
	if (date < startDate || !plan.days.length) {
		return null;
	}

	let days = 0;
	// Plans are followed for weeks, not years, so stepping day by day stays cheap.
	for (let current = startDate; current < date && days < 3660; current = shiftDate(current, 1)) {
		days++;
	}

	return days % plan.days.length;
}

/** The plan day as planned (not yet eaten) foods for the day log. */
export function planDayFoods(day: DietPlanDay): Omit<FoodEntry, 'id'>[] {
	return planDayLines(day).map((line) => ({
		meal: line.meal,
		name: line.food.name,
		foodId: line.food.id,
		qty: line.qty,
		kcal: line.kcal,
		protein: line.protein,
		carbs: line.carbs,
		fat: line.fat,
		eaten: false,
	}));
}

function round1(value: number): number {
	return Math.round(value * 10) / 10;
}
