import { Component, computed, DestroyRef, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { PageTitleService } from '../../../layouts/app-shell/page-title.service';
import { injectLocale } from '../../../feature/plan/locale';
import { AccountService } from '../../../feature/account/account.service';
import { findDietFood } from '../../../feature/nutrition/diet-plan.data';
import { COMMON_FOODS } from '../../../feature/nutrition/nutrition-foods.const';
import {
	FoodEntry,
	Macros,
	MAX_FOOD_ENTRIES,
	MealSlot,
	NutritionGoal,
} from '../../../feature/nutrition/nutrition.interface';
import { NutritionService } from '../../../feature/nutrition/nutrition.service';
import {
	kcalFromMacros,
	MEAL_SLOTS,
	NUTRITION_GOALS,
	nutritionTargets,
	sumMacros,
} from '../../../feature/nutrition/nutrition.util';
import { PlanService } from '../../../feature/plan/plan.service';
import { injectToday } from '../../../feature/plan/today';
import { STORE_PRODUCTS } from '../../../feature/store/store.data';
import { WeightService } from '../../../feature/weight/weight.service';
import { StateMessageComponent } from '../../../ui/state-message/state-message.component';

type LoadState = 'loading' | 'ready' | 'error';

interface QuickFood extends Macros {
	name: string;
}

const GLASS_ML = 250;

/** Store food with calories, offered next to the common foods ("Протеїн …, 30 г"). */
const STORE_FOODS: QuickFood[] = STORE_PRODUCTS.flatMap((product) =>
	product.nutrition && product.nutrition.kcal > 0
		? [{ ...product.nutrition, name: `${product.name}, ${product.nutrition.serving}` }]
		: [],
);

/**
 * Daily food plan and log, the Today page for eating: targets from weight and training days,
 * meals planned ahead and ticked off when eaten, water, and training-day tips.
 */
@Component({
	imports: [FormsModule, StateMessageComponent, TranslateDirective],
	templateUrl: './nutrition.component.html',
})
export class NutritionComponent {
	private readonly _account = inject(AccountService);
	private readonly _weights = inject(WeightService);
	private readonly _plan = inject(PlanService);

	protected readonly nutrition = inject(NutritionService);
	protected readonly meals = MEAL_SLOTS;
	protected readonly goals = NUTRITION_GOALS;
	protected readonly quickFoods: QuickFood[] = [...COMMON_FOODS, ...STORE_FOODS];
	protected readonly glassMl = GLASS_ML;

	protected readonly state = signal<LoadState>('loading');
	protected readonly saveError = signal(false);
	private readonly _day = injectToday((today, previous) => {
		// After midnight a page showing today moves on; another day the user picked stays.
		if (this.date() === previous) {
			void this.goToDate(today);
		}
	});
	protected readonly date = signal(this._day.today());
	protected readonly openMeal = signal<MealSlot | null>(null);

	/** The load of the shown day; saving waits for it. */
	private _dayLoading: Promise<void> = Promise.resolve();

	protected draft = emptyDraft();

	protected readonly weightKg = computed(
		() => this._weights.entries().at(-1)?.kg ?? this._account.profile()?.weightKg ?? null,
	);
	protected readonly trainingDay = computed(
		() => !!this._plan.activePlan()?.days.some((day) => day.date === this.date()),
	);
	protected readonly targets = computed(() => {
		const weight = this.weightKg();

		return weight
			? nutritionTargets(
					weight,
					this._account.profile()?.daysPerWeek ?? 3,
					this.nutrition.goal(),
					this.trainingDay(),
				)
			: null;
	});
	protected readonly foods = computed(() => this.nutrition.day()?.foods ?? []);
	protected readonly eaten = computed(() => sumMacros(this.foods().filter((food) => food.eaten)));
	protected readonly planned = computed(() => sumMacros(this.foods()));
	protected readonly waterMl = computed(() => this.nutrition.day()?.waterMl ?? 0);
	protected readonly isFuture = computed(() => this.date() > this._day.today());
	private readonly _locale = injectLocale();
	/** The shown day for the topbar date icon, in the UI language. */
	private readonly _dateParts = computed(() => {
		// YYYY-MM-DD is a calendar day; formatting it at UTC noon keeps it the same day everywhere.
		const date = new Date(`${this.date()}T12:00:00Z`);
		const parts = new Intl.DateTimeFormat(this._locale(), {
			day: 'numeric',
			month: 'short',
			timeZone: 'UTC',
		}).formatToParts(date);
		const label = new Intl.DateTimeFormat(this._locale(), {
			weekday: 'long',
			day: 'numeric',
			month: 'long',
			timeZone: 'UTC',
		}).format(date);

		return {
			day: parts.find((part) => part.type === 'day')?.value ?? '',
			month: (parts.find((part) => part.type === 'month')?.value ?? '').replace(/\.$/, ''),
			label,
		};
	});
	protected readonly macroRows = computed(() => {
		const target = this.targets();
		const eaten = this.eaten();
		const planned = this.planned();

		return target
			? [
					{
						key: 'protein',
						label: 'Білки',
						eaten: eaten.protein,
						planned: planned.protein,
						target: target.protein,
					},
					{
						key: 'carbs',
						label: 'Вуглеводи',
						eaten: eaten.carbs,
						planned: planned.carbs,
						target: target.carbs,
					},
					{
						key: 'fat',
						label: 'Жири',
						eaten: eaten.fat,
						planned: planned.fat,
						target: target.fat,
					},
				]
			: [];
	});

	constructor() {
		const pageTitle = inject(PageTitleService);

		effect(() => {
			pageTitle.datePicker.set({
				value: this.date(),
				...this._dateParts(),
				select: (date) => void this.goToDate(date),
			});
		});
		inject(DestroyRef).onDestroy(() => {
			pageTitle.datePicker.set(null);
		});
		void this.load();
	}

	protected async load() {
		this.state.set('loading');

		try {
			await Promise.all([
				this._weights.load(),
				this._plan.ensureLoaded(),
				this.nutrition.ensureSettings(),
			]);
			// The day starts from the diet plan, so it needs the settings first.
			this._dayLoading = this.nutrition.loadDay(this.date());
			await this._dayLoading;
			this.state.set('ready');
		} catch (error) {
			console.error(error);
			this.state.set('error');
		}
	}

	protected async goToDate(next: string) {
		if (!/^\d{4}-\d{2}-\d{2}$/.test(next) || next === this.date()) {
			return;
		}

		this.date.set(next);
		this.openMeal.set(null);
		this._dayLoading = this.nutrition.loadDay(next);
		try {
			await this._dayLoading;
		} catch (error) {
			console.error(error);
			// A day the user has already left doesn't matter.
			if (this.date() === next) {
				this.state.set('error');
			}
		}
	}

	/** Portion text of a diet-plan food, e.g. `150 г`; the template adds the `1.5 ×`. */
	protected portionOf(food: FoodEntry): string | null {
		return findDietFood(food.foodId)?.portion ?? null;
	}

	protected foodsIn(meal: MealSlot): FoodEntry[] {
		return this.foods().filter((food) => food.meal === meal);
	}

	protected mealKcal(meal: MealSlot): number {
		return sumMacros(this.foodsIn(meal)).kcal;
	}

	protected percent(value: number, target: number): number {
		return target > 0 ? Math.min(Math.round((value / target) * 100), 100) : 0;
	}

	protected round(value: number): number {
		return Math.round(value);
	}

	protected toggleForm(meal: MealSlot) {
		this.draft = emptyDraft();
		this.openMeal.set(this.openMeal() === meal ? null : meal);
	}

	protected pick(food: QuickFood) {
		this.draft = { ...food };
	}

	protected canAdd(): boolean {
		const { name, kcal, protein, carbs, fat } = this.draft;
		const numbers = [kcal, protein, carbs, fat].filter((value) => value !== null);

		return (
			!!name.trim() &&
			numbers.length > 0 &&
			numbers.every((value) => Number.isFinite(value) && value! >= 0 && value! <= 5000) &&
			this.foods().length < MAX_FOOD_ENTRIES
		);
	}

	protected async add(meal: MealSlot) {
		if (!this.canAdd()) {
			return;
		}

		const protein = this.draft.protein ?? 0;
		const carbs = this.draft.carbs ?? 0;
		const fat = this.draft.fat ?? 0;

		const saved = await this._saveToday(() =>
			this.nutrition.addFood({
				meal,
				name: this.draft.name.trim().slice(0, 120),
				kcal: Math.round(this.draft.kcal ?? kcalFromMacros(protein, carbs, fat)),
				protein,
				carbs,
				fat,
				// Planning ahead adds foods as planned; today and earlier they count as eaten.
				eaten: !this.isFuture(),
			}),
		);
		if (saved) {
			this.draft = emptyDraft();
			this.openMeal.set(null);
		}
	}

	protected toggleEaten(food: FoodEntry) {
		return this._save(() => this.nutrition.toggleEaten(food.id));
	}

	protected remove(food: FoodEntry) {
		return this._save(() => this.nutrition.removeFood(food.id));
	}

	protected changeWater(ml: number) {
		return this._saveToday(() => this.nutrition.setWater(this.waterMl() + ml));
	}

	protected setGoal(goal: NutritionGoal) {
		return this._save(() => this.nutrition.saveGoal(goal));
	}

	/** Adds to the shown day; when that was today and midnight has passed, to the new day. */
	private _saveToday(action: () => Promise<void>): Promise<boolean> {
		return this._save(async () => {
			this._day.refresh();

			const date = this.date();

			await this._dayLoading;
			if (this.nutrition.day()?.date !== date) {
				throw new Error('Another day was opened before saving.');
			}
			await action();
		});
	}

	private async _save(action: () => Promise<void>): Promise<boolean> {
		this.saveError.set(false);
		try {
			await action();
			return true;
		} catch (error) {
			console.error(error);
			this.saveError.set(true);
			return false;
		}
	}
}

function emptyDraft(): {
	name: string;
	kcal: number | null;
	protein: number | null;
	carbs: number | null;
	fat: number | null;
} {
	return { name: '', kcal: null, protein: null, carbs: null, fat: null };
}
