import { inject, Service, signal } from '@angular/core';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { FirebaseService } from '../firebase/firebase.service';
import { localToday } from '../plan/plan.util';
import { findDietPlan, planDayFoods, planDayIndex } from './diet-plan.data';
import {
	FoodEntry,
	MAX_FOOD_ENTRIES,
	MAX_WATER_ML,
	NUTRITION_SCHEMA_VERSION,
	NUTRITION_SETTINGS_ID,
	NutritionDay,
	NutritionGoal,
	NutritionSettings,
} from './nutrition.interface';

/**
 * Meals and water per day at `users/{uid}/nutrition/{date}`; the diet goal and the diet plan being
 * followed at `nutrition/settings`. A day with nothing saved yet starts with the plan's foods for
 * that day, planned (not eaten), and is saved on the first change.
 */
@Service()
export class NutritionService {
	private readonly _firebase = inject(FirebaseService);

	readonly goal = signal<NutritionGoal>('maintain');
	readonly activePlanId = signal<string | null>(null);
	readonly planStartDate = signal<string | null>(null);
	readonly day = signal<NutritionDay | null>(null);

	private _settingsUid: string | null = null;
	private _settings: Promise<void> | null = null;
	/** Number of the latest day request; answers to earlier ones are dropped. */
	private _dayRequest = 0;

	/** Loads the settings once per signed-in user. */
	ensureSettings(): Promise<void> {
		const uid = this._firebase.auth?.currentUser?.uid ?? null;

		if (uid !== this._settingsUid || !this._settings) {
			this._settingsUid = uid;
			this._settings = this.loadSettings().catch((error: unknown) => {
				this._settings = null;
				throw error;
			});
		}

		return this._settings;
	}

	async loadSettings(): Promise<void> {
		const { db, uid } = this._context();
		const snapshot = await getDoc(doc(db, 'users', uid, 'nutrition', NUTRITION_SETTINGS_ID));

		if (this._firebase.auth?.currentUser?.uid !== uid) {
			return;
		}

		const settings = snapshot.data() as NutritionSettings | undefined;
		const plan = findDietPlan(settings?.activePlanId);

		this.goal.set(settings?.goal ?? 'maintain');
		// A plan removed from the catalog counts as no plan.
		this.activePlanId.set(plan ? plan.id : null);
		this.planStartDate.set(plan ? (settings?.planStartDate ?? null) : null);
	}

	saveGoal(goal: NutritionGoal): Promise<void> {
		return this._saveSettings({ goal });
	}

	/** Follows a diet plan from today; its goal becomes the nutrition goal. */
	startPlan(planId: string): Promise<void> {
		const plan = findDietPlan(planId);

		if (!plan) {
			return Promise.reject(new Error('Unknown diet plan.'));
		}

		return this._saveSettings({ goal: plan.goal, activePlanId: plan.id, planStartDate: localToday() });
	}

	stopPlan(): Promise<void> {
		return this._saveSettings({ activePlanId: null, planStartDate: null });
	}

	private async _saveSettings(change: Partial<Pick<NutritionSettings, 'goal' | 'activePlanId' | 'planStartDate'>>) {
		const { db, uid } = this._context();
		const previous = { goal: this.goal(), activePlanId: this.activePlanId(), planStartDate: this.planStartDate() };
		const next = { ...previous, ...change };

		this._applySettings(next);
		try {
			await setDoc(doc(db, 'users', uid, 'nutrition', NUTRITION_SETTINGS_ID), {
				schemaVersion: NUTRITION_SCHEMA_VERSION,
				...next,
				updatedAt: serverTimestamp(),
			});
		} catch (error) {
			this._applySettings(previous);
			throw error;
		}
	}

	private _applySettings(settings: Pick<NutritionSettings, 'goal' | 'activePlanId' | 'planStartDate'>) {
		this.goal.set(settings.goal);
		this.activePlanId.set(settings.activePlanId);
		this.planStartDate.set(settings.planStartDate);
	}

	/** Opens a day. Until it is loaded there is no day, so nothing can be saved to the one left behind. */
	async loadDay(date: string): Promise<void> {
		const { db, uid } = this._context();
		const request = ++this._dayRequest;

		if (this.day()?.date !== date) {
			this.day.set(null);
		}

		const snapshot = await getDoc(doc(db, 'users', uid, 'nutrition', date));

		// Another day was opened (or the user signed out) before this answer came.
		if (request !== this._dayRequest) {
			return;
		}

		this.day.set(
			(snapshot.data() as NutritionDay | undefined) ?? {
				schemaVersion: NUTRITION_SCHEMA_VERSION,
				date,
				foods: this._planFoods(date),
				waterMl: 0,
				updatedAt: null,
			},
		);
	}

	reset() {
		this._settingsUid = null;
		this._settings = null;
		this._dayRequest++;
		this._applySettings({ goal: 'maintain', activePlanId: null, planStartDate: null });
		this.day.set(null);
	}

	/** The active plan's foods for `date`, as planned entries. */
	private _planFoods(date: string): FoodEntry[] {
		const plan = findDietPlan(this.activePlanId());
		const start = this.planStartDate();
		const index = plan && start ? planDayIndex(plan, start, date) : null;

		return plan && index !== null
			? planDayFoods(plan.days[index]!).map((food) => ({ ...food, id: crypto.randomUUID() }))
			: [];
	}

	addFood(food: Omit<FoodEntry, 'id'>): Promise<void> {
		return this._update((day) => {
			if (day.foods.length >= MAX_FOOD_ENTRIES) {
				throw new Error('Too many foods for one day.');
			}
			return { ...day, foods: [...day.foods, { ...food, id: crypto.randomUUID() }] };
		});
	}

	removeFood(id: string): Promise<void> {
		return this._update((day) => ({ ...day, foods: day.foods.filter((food) => food.id !== id) }));
	}

	toggleEaten(id: string): Promise<void> {
		return this._update((day) => ({
			...day,
			foods: day.foods.map((food) => (food.id === id ? { ...food, eaten: !food.eaten } : food)),
		}));
	}

	setWater(ml: number): Promise<void> {
		return this._update((day) => ({
			...day,
			waterMl: Math.min(Math.max(Math.round(ml), 0), MAX_WATER_ML),
		}));
	}

	/** Applies the change at once and saves it; restores the previous day if saving fails. */
	private async _update(change: (day: NutritionDay) => NutritionDay): Promise<void> {
		const previous = this.day();

		if (!previous) {
			throw new Error('Day not loaded.');
		}

		const next = change(previous);
		const { db, uid } = this._context();

		this.day.set(next);
		try {
			await setDoc(doc(db, 'users', uid, 'nutrition', next.date), {
				schemaVersion: NUTRITION_SCHEMA_VERSION,
				date: next.date,
				foods: next.foods,
				waterMl: next.waterMl,
				updatedAt: serverTimestamp(),
			});
		} catch (error) {
			if (this.day() === next) {
				this.day.set(previous);
			}
			throw error;
		}
	}

	private _context() {
		const uid = this._firebase.auth?.currentUser?.uid;
		const db = this._firebase.firestore;

		if (!uid || !db) {
			throw new Error('Not signed in.');
		}

		return { db, uid };
	}
}
