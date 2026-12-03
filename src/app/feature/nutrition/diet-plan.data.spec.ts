import { describe, expect, it } from 'vitest';
import {
	DIET_FOODS,
	DIET_PLANS,
	DIETITIANS,
	findDietFood,
	planAverages,
	planDayFoods,
	planDayIndex,
} from './diet-plan.data';

describe('diet plan catalog', () => {
	it('has plans from both dietitians, each with known foods on every day', () => {
		expect(DIETITIANS.map((dietitian) => dietitian.id).sort()).toEqual(['female', 'male']);
		expect(new Set(DIET_PLANS.map((plan) => plan.id)).size).toBe(DIET_PLANS.length);
		expect(new Set(DIET_FOODS.map((food) => food.id)).size).toBe(DIET_FOODS.length);

		for (const dietitian of DIETITIANS) {
			expect(DIET_PLANS.some((plan) => plan.dietitian === dietitian.id), dietitian.id).toBe(true);
		}

		for (const plan of DIET_PLANS) {
			expect(plan.days.length, plan.id).toBeGreaterThan(0);
			for (const day of plan.days) {
				for (const items of Object.values(day)) {
					for (const item of items) {
						expect(findDietFood(item.food), `${plan.id}: ${item.food}`).toBeDefined();
						expect(item.qty).toBeGreaterThan(0);
					}
				}
			}
		}
	});

	it('keeps food energy consistent with its macros', () => {
		for (const food of DIET_FOODS) {
			const fromMacros = food.protein * 4 + food.carbs * 4 + food.fat * 9;

			expect(Math.abs(food.kcal - fromMacros), food.id).toBeLessThanOrEqual(Math.max(food.kcal * 0.15, 10));
		}
	});

	it('gives a gain plan more energy than a lose plan', () => {
		const average = (goal: string) =>
			DIET_PLANS.filter((plan) => plan.goal === goal).map((plan) => planAverages(plan).kcal);

		expect(Math.min(...average('gain'))).toBeGreaterThan(Math.max(...average('lose')));
	});
});

describe('planDayIndex and planDayFoods', () => {
	const plan = DIET_PLANS[0]!;

	it('counts days from the start and repeats the plan', () => {
		expect(planDayIndex(plan, '2026-12-03', '2026-12-02')).toBeNull();
		expect(planDayIndex(plan, '2026-12-03', '2026-12-03')).toBe(0);
		expect(planDayIndex(plan, '2026-12-03', '2026-12-05')).toBe(2 % plan.days.length);
		expect(planDayIndex(plan, '2026-12-28', '2027-01-04')).toBe(7 % plan.days.length);
	});

	it('turns a plan day into planned foods', () => {
		const foods = planDayFoods(plan.days[0]!);

		expect(foods.length).toBeGreaterThan(0);
		expect(foods.every((food) => !food.eaten && !!food.foodId)).toBe(true);
	});
});
