import '@angular/compiler';
import { Injector, runInInjectionContext, signal } from '@angular/core';
import { generatePlan, validatePlan } from '@trainup/planner';
import { getDocsFromServer } from 'firebase/firestore';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountService } from '../account/account.service';
import { ExerciseCatalogService } from '../exercise/exercise-catalog.service';
import { ExerciseFlagService } from '../exercise-flag/exercise-flag.service';
import { FirebaseService } from '../firebase/firebase.service';
import { WorkoutSessionService } from '../workout-session/workout-session.service';
import { PlanService } from './plan.service';

const batch = vi.hoisted(() => ({
	set: vi.fn(),
	update: vi.fn(),
	commit: vi.fn(async () => undefined),
}));

vi.mock('../firebase/firebase.service', () => ({ FirebaseService: class {} }));
vi.mock('../account/account.service', () => ({ AccountService: class {} }));
vi.mock('../exercise/exercise-catalog.service', () => ({ ExerciseCatalogService: class {} }));
vi.mock('../exercise-flag/exercise-flag.service', () => ({ ExerciseFlagService: class {} }));
vi.mock('../workout-session/workout-session.service', () => ({
	WorkoutSessionService: class {},
	toFeedback: vi.fn(),
}));
vi.mock('@trainup/planner', () => ({
	generatePlan: vi.fn(() => ({ ok: true, plan: {} })),
	validatePlan: vi.fn(() => []),
	recommendAdjustment: () => 'keep',
	nextAdjustment: () => 'keep',
}));
vi.mock('firebase/firestore', () => ({
	collection: vi.fn(),
	doc: (_: unknown, ...path: string[]) => path.at(-1) ?? 'new',
	getDocsFromServer: vi.fn(),
	query: vi.fn(),
	where: vi.fn(),
	serverTimestamp: vi.fn(),
	writeBatch: () => batch,
}));

const offline = Object.assign(new Error('offline'), { code: 'unavailable' });
const answer = (...ids: string[]) =>
	({
		docs: ids.map((id, index) => ({ id, data: () => ({ createdAt: { toMillis: () => index } }) })),
	}) as never;

function createService(): PlanService {
	const ready = async () => undefined;
	const injector = Injector.create({
		providers: [
			{
				provide: FirebaseService,
				useValue: { firestore: {}, auth: { currentUser: { uid: 'u1' } } },
			},
			{
				provide: AccountService,
				useValue: {
					profile: signal({}),
					setup: signal({ equipment: [], customEquipment: [], floor: {}, ceiling: {} }),
					activeLimitations: signal([]),
				},
			},
			{ provide: ExerciseCatalogService, useValue: { ensureLoaded: ready, source: signal([]) } },
			{ provide: ExerciseFlagService, useValue: { ensureLoaded: ready, pausedIds: signal([]) } },
			{ provide: WorkoutSessionService, useValue: { planSessions: signal(new Map()) } },
		],
	});

	return runInInjectionContext(injector, () => new PlanService());
}

describe('PlanService', () => {
	const read = vi.mocked(getDocsFromServer);

	beforeEach(() => {
		read.mockReset();
		batch.update.mockClear();
	});

	it('keeps the plan when a refresh fails without a connection', async () => {
		const service = createService();

		read.mockResolvedValueOnce(answer('a'));
		await service.ensureLoaded();
		read.mockRejectedValueOnce(offline);

		await expect(service.refresh()).rejects.toBe(offline);
		expect(service.activePlan()?.id).toBe('a');
		await expect(service.ensureLoaded()).resolves.toBeUndefined();
	});

	it('tries again after the first load failed', async () => {
		const service = createService();

		read.mockRejectedValueOnce(offline);
		await expect(service.ensureLoaded()).rejects.toBe(offline);
		expect(service.loaded()).toBe(false);

		read.mockResolvedValueOnce(answer('a'));
		await service.ensureLoaded();
		expect(service.activePlan()?.id).toBe('a');
	});

	it('drops an answer that arrives after sign-out', async () => {
		const service = createService();

		read.mockResolvedValueOnce(answer('a'));
		const loading = service.ensureLoaded();

		service.reset();
		await loading;
		expect(service.activePlan()).toBeNull();
	});

	it('retires every active plan the server knows, even with none loaded in the app', async () => {
		const service = createService();

		read.mockResolvedValueOnce(answer('a', 'b')).mockResolvedValueOnce(answer('new'));
		await service.generateAndSave();

		expect(generatePlan).toHaveBeenCalled();
		expect(validatePlan).toHaveBeenCalled();
		expect(batch.update.mock.calls).toEqual([
			['a', { status: 'superseded' }],
			['b', { status: 'superseded' }],
		]);
		expect(service.activePlan()?.id).toBe('new');
	});
});
