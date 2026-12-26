/** Browser storage keys holding one person's data; all of them are cleared when the session ends. */
export const CHECKOUT_STORAGE_KEY = 'trainup.checkout';
export const CART_STORAGE_KEY = 'trainup-cart';
export const RETURN_URL_STORAGE_KEY = 'trainup.returnUrl';
/** Unfinished workouts, with pain areas and notes: `workout-draft-{planId}-{dayIndex}`. */
export const WORKOUT_DRAFT_KEY_PREFIX = 'workout-draft-';

/** Removes the personal keys; device preferences (theme, language, trainer) stay. */
export function clearPersonalKeys(storage: Storage): void {
	const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));

	for (const key of keys) {
		if (
			key === CHECKOUT_STORAGE_KEY ||
			key === CART_STORAGE_KEY ||
			key === RETURN_URL_STORAGE_KEY ||
			key?.startsWith(WORKOUT_DRAFT_KEY_PREFIX)
		) {
			storage.removeItem(key);
		}
	}
}

export function clearPersonalStorage(): void {
	for (const storage of [() => localStorage, () => sessionStorage]) {
		try {
			clearPersonalKeys(storage());
		} catch {
			// Blocked storage has nothing to clear.
		}
	}
}
