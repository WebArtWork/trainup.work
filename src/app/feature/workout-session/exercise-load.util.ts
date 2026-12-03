import type { Exercise } from '@trainup/planner';
import { WorkoutSession } from './workout-session.interface';

/** Equipment whose weight you choose; exercises with it get a kg field for every set. */
const LOADED_EQUIPMENT = ['dumbbells', 'kettlebell', 'barbell', 'cable-machine', 'machines'];
const PLATE_LOADED = ['barbell', 'cable-machine', 'machines'];

export const MAX_SET_WEIGHT_KG = 500;

/** True when the exercise is done with a weight you pick (dumbbells, kettlebell, barbell, machine). */
export function usesExternalLoad(exercise: Pick<Exercise, 'equipmentRequired'> | null | undefined): boolean {
	return !!exercise?.equipmentRequired.some((group) =>
		group.anyOf.some((type) => LOADED_EQUIPMENT.includes(type)),
	);
}

/**
 * One tap on + or −: 2.5 kg for barbells and machines (smallest common plates), 1 kg for light
 * dumbbells and kettlebells up to 10 kg, then 2 kg (12, 14, 16 … as fixed pairs are sold).
 */
export function changeWeight(
	exercise: Pick<Exercise, 'equipmentRequired'> | null | undefined,
	kg: number | null,
	direction: 1 | -1,
): number {
	const current = kg ?? 0;
	const plates = !!exercise?.equipmentRequired.some((group) =>
		group.anyOf.some((type) => PLATE_LOADED.includes(type)),
	);
	const step = plates ? 2.5 : direction > 0 ? (current < 10 ? 1 : 2) : current <= 10 ? 1 : 2;
	const next = Math.round((current + step * direction) * 10) / 10;

	return Math.min(Math.max(next, 0), MAX_SET_WEIGHT_KG);
}

/** Weights of each set the last time the exercise was done (newest session first), or null. */
export function lastWeights(history: WorkoutSession[], exerciseId: string): (number | null)[] | null {
	for (const session of history) {
		const exercise = session.exercises.find((item) => item.exerciseId === exerciseId);
		const weights = exercise?.sets.map((set) => (set.status === 'done' ? (set.weightKg ?? null) : null));

		if (weights?.some((kg) => kg !== null)) {
			return weights;
		}
	}

	return null;
}

export interface WeightPoint {
	date: string;
	/** Heaviest done set of the session, with its reps. */
	topKg: number;
	reps: number | null;
}

/** Heaviest set per session for one exercise, oldest first. */
export function weightProgress(history: WorkoutSession[], exerciseId: string): WeightPoint[] {
	return history
		.flatMap((session) => {
			const sets = (session.exercises.find((item) => item.exerciseId === exerciseId)?.sets ?? []).filter(
				(set) => set.status === 'done' && typeof set.weightKg === 'number',
			);

			if (!sets.length) {
				return [];
			}

			const top = sets.reduce((best, set) =>
				set.weightKg! > best.weightKg! || (set.weightKg === best.weightKg && (set.reps ?? 0) > (best.reps ?? 0))
					? set
					: best,
			);

			return [{ date: session.date, topKg: top.weightKg!, reps: top.reps }];
		})
		.sort((a, b) => a.date.localeCompare(b.date));
}
