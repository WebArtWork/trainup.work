import { describe, expect, it } from 'vitest';
import { kcalFromMacros, nutritionTargets, shiftDate, sumMacros } from './nutrition.util';

describe('nutritionTargets', () => {
	it('gives more protein when losing fat and more energy when gaining', () => {
		const lose = nutritionTargets(80, 3, 'lose', false);
		const keep = nutritionTargets(80, 3, 'maintain', false);
		const gain = nutritionTargets(80, 3, 'gain', false);

		expect(keep).toEqual({ kcal: 2400, protein: 128, carbs: 328, fat: 64, waterMl: 2800 });
		expect(lose.protein).toBeGreaterThan(keep.protein);
		expect(lose.kcal).toBeLessThan(keep.kcal);
		expect(gain.kcal).toBeGreaterThan(keep.kcal);
	});

	it('adds energy and water on training days', () => {
		const rest = nutritionTargets(70, 4, 'maintain', false);
		const training = nutritionTargets(70, 4, 'maintain', true);

		expect(training.kcal - rest.kcal).toBe(150);
		expect(training.waterMl - rest.waterMl).toBe(500);
	});
});

describe('helpers', () => {
	it('sums foods, derives calories and shifts dates across months', () => {
		const food = { id: 'a', meal: 'lunch' as const, name: 'x', eaten: true };

		expect(
			sumMacros([
				{ ...food, kcal: 100, protein: 10, carbs: 5, fat: 2 },
				{ ...food, kcal: 50, protein: 1, carbs: 10, fat: 0 },
			]),
		).toEqual({ kcal: 150, protein: 11, carbs: 15, fat: 2 });
		expect(kcalFromMacros(10, 20, 5)).toBe(165);
		expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01');
		expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28');
	});
});
