import { computed, inject, Service, signal } from '@angular/core';
import {
	generatePlan,
	LoadAdjustment,
	nextAdjustment,
	PlannerInput,
	recommendAdjustment,
	PlanResult,
	PlanViolation,
	validatePlan,
} from '@trainup/planner';
import {
	collection,
	doc,
	Firestore,
	getDocsFromServer,
	query,
	serverTimestamp,
	where,
	writeBatch,
} from 'firebase/firestore';
import { AccountService } from '../account/account.service';
import { pickSetupInput } from '../account/account.util';
import { ExerciseCatalogService } from '../exercise/exercise-catalog.service';
import { ExerciseFlagService } from '../exercise-flag/exercise-flag.service';
import { toFeedback, WorkoutSessionService } from '../workout-session/workout-session.service';
import { FirebaseService } from '../firebase/firebase.service';
import { StoredPlan } from './plan.interface';
import { localToday, newestPlan, stableStringify } from './plan.util';

export class PlanValidationError extends Error {
	constructor(readonly violations: PlanViolation[]) {
		super(`Generated plan failed validation: ${violations.map((v) => v.code).join(', ')}`);
	}
}

/** The signed-in user's active plan: generate, validate, save (README §6.2). */
@Service()
export class PlanService {
	private readonly _firebase = inject(FirebaseService);
	private readonly _accountService = inject(AccountService);
	private readonly _catalog = inject(ExerciseCatalogService);
	private readonly _flags = inject(ExerciseFlagService);
	private readonly _sessions = inject(WorkoutSessionService);

	readonly activePlan = signal<StoredPlan | null>(null);
	readonly loaded = signal(false);

	/** The saved setup or profile changed since the plan was built; offer an explicit regenerate. */
	readonly isOutdated = computed(() => {
		const plan = this.activePlan();
		const current = this._snapshot();

		return !!plan && !!current && stableStringify(_inputOf(plan.input)) !== stableStringify(current);
	});

	/** Feedback-based suggestion from the active plan's finished workouts (README §6.4). */
	readonly recommendation = computed(() =>
		recommendAdjustment([...this._sessions.planSessions().values()].map(toFeedback)),
	);

	/** The adjustment the next plan would use; differs from the active one only on a clear signal. */
	readonly suggestedAdjustment = computed<LoadAdjustment>(() =>
		nextAdjustment(this.activePlan()?.input.adjustment ?? 'keep', this.recommendation()),
	);

	/** Upcoming workouts still contain an exercise the user reported pain in. */
	readonly needsReview = computed(() => {
		const paused = new Set(this._flags.pausedIds());
		const today = localToday();

		return (
			!!paused.size &&
			!!this.activePlan()?.days.some(
				(day) => day.date >= today && day.exercises.some((item) => paused.has(item.exerciseId)),
			)
		);
	});

	private _uid: string | null = null;
	private _loading: Promise<void> | null = null;

	ensureLoaded(): Promise<void> {
		const uid = this._firebase.auth?.currentUser?.uid ?? null;

		if (uid !== this._uid || !this._loading) {
			this._uid = uid;

			const loading = this._load().catch((error: unknown) => {
				if (this._loading === loading) {
					this._loading = null;
				}

				throw error;
			});

			this._loading = loading;
		}

		return this._loading;
	}

	/** Reads the active plan again; the AI assistant can change it while the app is open. On failure (no connection) the loaded plan stays. */
	async refresh(): Promise<void> {
		if (!this._uid) {
			return;
		}

		const loading = this._load();

		await loading;
		this._loading = loading;
	}

	reset() {
		this._uid = null;
		this._loading = null;
		this.activePlan.set(null);
		this.loaded.set(false);
	}

	/**
	 * Builds a new plan from the saved profile and setup. A feasible plan is validated, saved as the
	 * active plan, and every earlier active one is kept as `superseded` (completed sessions stay intact).
	 */
	async generateAndSave(): Promise<PlanResult> {
		await Promise.all([this._catalog.ensureLoaded(), this._flags.ensureLoaded()]);

		const input = this._plannerInput();
		const result = generatePlan(input);

		if (!result.ok) {
			return result;
		}

		const violations = validatePlan(result.plan, input);

		if (violations.length) {
			throw new PlanValidationError(violations);
		}

		const { db, uid } = this._context();
		// Asked from the server, not from `activePlan`, which can be out of date.
		const previous = await this._loadActive(uid);
		const batch = writeBatch(db);
		const ref = doc(collection(db, 'users', uid, 'plans'));

		batch.set(ref, { ...result.plan, status: 'active', createdAt: serverTimestamp() });

		for (const plan of previous) {
			batch.update(doc(db, 'users', uid, 'plans', plan.id), { status: 'superseded' });
		}

		await batch.commit();
		this._loading = null;
		await this.ensureLoaded();

		return result;
	}

	private async _load() {
		const uid = this._uid;

		if (!uid) {
			this.activePlan.set(null);
			this.loaded.set(true);
			return;
		}

		const plans = await this._loadActive(uid);

		// The user signed out while the answer was on its way.
		if (uid !== this._uid) {
			return;
		}

		this.activePlan.set(newestPlan(plans));
		this.loaded.set(true);
	}

	/** Server only: offline, `getDocs` answers with an empty cache, as if there were no plan. */
	private async _loadActive(uid: string): Promise<StoredPlan[]> {
		const snapshot = await getDocsFromServer(
			query(collection(this._db(), 'users', uid, 'plans'), where('status', '==', 'active')),
		);

		return snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as StoredPlan);
	}

	private _snapshot() {
		const profile = this._accountService.profile();
		const setup = this._accountService.setup();

		if (!profile || !setup) {
			return null;
		}

		return {
			profile: {
				goal: profile.goal,
				fitnessLevel: profile.fitnessLevel,
				daysPerWeek: profile.daysPerWeek,
				sessionMinutes: profile.sessionMinutes,
				preferredDays: profile.preferredDays,
			},
			setup: pickSetupInput(setup),
			limitations: this._accountService
				.activeLimitations()
				.map((limitation) => limitation.area)
				.sort(),
		};
	}

	private _plannerInput(): PlannerInput {
		const snapshot = this._snapshot();

		if (!snapshot) {
			throw new Error('Profile and training setup must be saved before planning.');
		}

		return {
			...snapshot,
			catalog: this._catalog.source(),
			startDate: localToday(),
			pausedExerciseIds: this._flags.pausedIds(),
			adjustment: this.suggestedAdjustment(),
		};
	}

	private _context(): { db: Firestore; uid: string } {
		const uid = this._firebase.auth?.currentUser?.uid;

		if (!uid) {
			throw new Error('No signed-in user.');
		}

		return { db: this._db(), uid };
	}

	private _db(): Firestore {
		const db = this._firebase.firestore;

		if (!db) {
			throw new Error('Firestore is only available in the browser.');
		}

		return db;
	}
}

function _inputOf(input: StoredPlan['input']) {
	return { profile: input.profile, setup: input.setup, limitations: [...input.limitations].sort() };
}
