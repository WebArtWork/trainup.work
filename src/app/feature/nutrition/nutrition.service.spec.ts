import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { getDoc, setDoc } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FirebaseService } from '../firebase/firebase.service';
import { NutritionService } from './nutrition.service';

vi.mock('../firebase/firebase.service', () => ({ FirebaseService: class {} }));
vi.mock('firebase/firestore', () => ({
	doc: (_db: unknown, ...path: string[]) => path.at(-1),
	getDoc: vi.fn(),
	setDoc: vi.fn(async () => undefined),
	serverTimestamp: () => null,
}));

const firebase = { firestore: {}, auth: { currentUser: { uid: 'u1' } } };

function createService(): NutritionService {
	const injector = Injector.create({ providers: [{ provide: FirebaseService, useValue: firebase }] });

	return runInInjectionContext(injector, () => new NutritionService());
}

describe('NutritionService.loadDay', () => {
	const answers = new Map<string, () => void>();

	beforeEach(() => {
		answers.clear();
		vi.mocked(setDoc).mockClear();
		vi.mocked(getDoc).mockImplementation(
			(ref) =>
				new Promise((resolve) => {
					answers.set(ref as unknown as string, () => resolve({ data: () => undefined } as never));
				}),
		);
	});

	it('ignores the answer of a day that was left', async () => {
		const service = createService();
		const first = service.loadDay('2026-12-01');
		const second = service.loadDay('2026-12-02');

		answers.get('2026-12-02')!();
		await second;
		answers.get('2026-12-01')!();
		await first;

		expect(service.day()?.date).toBe('2026-12-02');
	});

	it('saves nothing to the previous day while the next one is loading', async () => {
		const service = createService();
		const first = service.loadDay('2026-12-01');

		answers.get('2026-12-01')!();
		await first;
		void service.loadDay('2026-12-02');

		await expect(service.setWater(250)).rejects.toThrow('Day not loaded.');
		expect(setDoc).not.toHaveBeenCalled();
	});
});
