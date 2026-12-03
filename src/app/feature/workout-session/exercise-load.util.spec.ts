import { describe, expect, it } from 'vitest';
import { changeWeight, lastWeights, usesExternalLoad, weightProgress } from './exercise-load.util';
import { WorkoutSession } from './workout-session.interface';

const needs = (...types: string[]) => ({ equipmentRequired: [{ anyOf: types }] }) as never;

const session = (date: string, sets: { kg?: number | null; reps?: number; done?: boolean }[]) =>
	({
		date,
		exercises: [
			{
				exerciseId: 'press',
				sets: sets.map((set) => ({
					status: set.done === false ? 'skipped' : 'done',
					reps: set.reps ?? 10,
					durationSeconds: null,
					weightKg: set.kg,
				})),
			},
		],
	}) as unknown as WorkoutSession;

describe('exercise load', () => {
	it('knows which exercises use a chosen weight', () => {
		expect(usesExternalLoad(needs('dumbbells'))).toBe(true);
		expect(usesExternalLoad(needs('barbell'))).toBe(true);
		expect(usesExternalLoad(needs('pull-up-bar'))).toBe(false);
		expect(usesExternalLoad({ equipmentRequired: [] } as never)).toBe(false);
	});

	it('steps like real dumbbells and plates', () => {
		expect(changeWeight(needs('dumbbells'), 9, 1)).toBe(10);
		expect(changeWeight(needs('dumbbells'), 10, 1)).toBe(12);
		expect(changeWeight(needs('dumbbells'), 12, -1)).toBe(10);
		expect(changeWeight(needs('dumbbells'), 10, -1)).toBe(9);
		expect(changeWeight(needs('barbell'), 40, 1)).toBe(42.5);
		expect(changeWeight(needs('dumbbells'), null, 1)).toBe(1);
		expect(changeWeight(needs('dumbbells'), 0, -1)).toBe(0);
	});

	it('reads the newest weights and the heaviest set per session', () => {
		const history = [
			session('2026-12-03', [{ kg: 14 }, { kg: 14, reps: 8 }, { kg: null, done: false }]),
			session('2026-11-28', [{ kg: 12 }, { kg: 12, reps: 12 }]),
		];

		expect(lastWeights(history, 'press')).toEqual([14, 14, null]);
		expect(lastWeights(history, 'squat')).toBeNull();
		expect(weightProgress(history, 'press')).toEqual([
			{ date: '2026-11-28', topKg: 12, reps: 12 },
			{ date: '2026-12-03', topKg: 14, reps: 10 },
		]);
	});
});
