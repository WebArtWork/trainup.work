import { describe, expect, it } from 'vitest';
import { clearPersonalKeys } from './personal-storage.util';

function fakeStorage(keys: string[]): Storage {
	const items = new Map(keys.map((key) => [key, 'x']));

	return {
		get length() {
			return items.size;
		},
		key: (index: number) => [...items.keys()][index] ?? null,
		getItem: (key: string) => items.get(key) ?? null,
		setItem: (key: string, value: string) => void items.set(key, value),
		removeItem: (key: string) => void items.delete(key),
		clear: () => items.clear(),
	};
}

describe('clearPersonalKeys', () => {
	it('removes checkout details, the cart, every workout draft and the return URL', () => {
		const storage = fakeStorage([
			'workout-draft-planA-0',
			'workout-draft-planA-1',
			'trainup.checkout',
			'trainup-cart',
			'trainup.returnUrl',
		]);

		clearPersonalKeys(storage);

		expect(storage.length).toBe(0);
	});

	it('keeps device preferences and public data', () => {
		const storage = fakeStorage(['trainup.trainer', 'trainup.checkout', 'novaposhta-cities']);

		clearPersonalKeys(storage);

		expect(storage.key(0)).toBe('trainup.trainer');
		expect(storage.key(1)).toBe('novaposhta-cities');
		expect(storage.length).toBe(2);
	});
});
