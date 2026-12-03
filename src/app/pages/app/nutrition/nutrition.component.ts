import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { environment } from '../../../../environments/environment';
import { AccountService } from '../../../feature/account/account.service';
import { findDietFood, findDietPlan, planDayIndex } from '../../../feature/nutrition/diet-plan.data';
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
	shiftDate,
	sumMacros,
} from '../../../feature/nutrition/nutrition.util';
import { PlanService } from '../../../feature/plan/plan.service';
import { localToday } from '../../../feature/plan/plan.util';
import { STORE_PRODUCTS } from '../../../feature/store/store.data';
import { WEIGHT_LIMITS } from '../../../feature/weight/weight.interface';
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
	imports: [FormsModule, RouterLink, StateMessageComponent, TranslateDirective],
	templateUrl: './nutrition.component.html',
})
export class NutritionComponent {
	private readonly _account = inject(AccountService);
	private readonly _weights = inject(WeightService);
	private readonly _plan = inject(PlanService);

	protected readonly nutrition = inject(NutritionService);
	protected readonly showStore = !environment.mobile;
	protected readonly meals = MEAL_SLOTS;
	protected readonly goals = NUTRITION_GOALS;
	protected readonly quickFoods: QuickFood[] = [...COMMON_FOODS, ...STORE_FOODS];
	protected readonly weightLimits = WEIGHT_LIMITS;
	protected readonly glassMl = GLASS_ML;

	protected readonly state = signal<LoadState>('loading');
	protected readonly saveError = signal(false);
	protected readonly today = localToday();
	protected readonly date = signal(this.today);
	protected readonly openMeal = signal<MealSlot | null>(null);

	protected weightInput: number | null = null;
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
	protected readonly activePlan = computed(() => findDietPlan(this.nutrition.activePlanId()) ?? null);
	/** 1-based day of the active plan on the shown date, or null before it starts. */
	protected readonly planDay = computed(() => {
		const plan = this.activePlan();
		const start = this.nutrition.planStartDate();
		const index = plan && start ? planDayIndex(plan, start, this.date()) : null;

		return index === null ? null : index + 1;
	});
	protected readonly foods = computed(() => this.nutrition.day()?.foods ?? []);
	protected readonly eaten = computed(() => sumMacros(this.foods().filter((food) => food.eaten)));
	protected readonly planned = computed(() => sumMacros(this.foods()));
	protected readonly waterMl = computed(() => this.nutrition.day()?.waterMl ?? 0);
	protected readonly isFuture = computed(() => this.date() > this.today);
	protected readonly dayLabel = computed(() => {
		const offset = { [shiftDate(this.today, -1)]: 'Вчора', [this.today]: 'Сьогодні', [shiftDate(this.today, 1)]: 'Завтра' };

		return offset[this.date()] ?? null;
	});
	protected readonly dateText = computed(() => {
		const [year, month, day] = this.date().split('-').map(Number);

		return new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(
			new Date(year, month - 1, day),
		);
	});
	protected readonly macroRows = computed(() => {
		const target = this.targets();
		const eaten = this.eaten();
		const planned = this.planned();

		return target
			? [
					{ key: 'protein', label: 'Білки', eaten: eaten.protein, planned: planned.protein, target: target.protein },
					{ key: 'carbs', label: 'Вуглеводи', eaten: eaten.carbs, planned: planned.carbs, target: target.carbs },
					{ key: 'fat', label: 'Жири', eaten: eaten.fat, planned: planned.fat, target: target.fat },
				]
			: [];
	});

	constructor() {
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
			await Promise.all([
				this.nutrition.loadDay(this.date()),
			]);
			this.state.set('ready');
		} catch (error) {
			console.error(error);
			this.state.set('error');
		}
	}

	protected async goToDay(days: number) {
		const next = shiftDate(this.date(), days);

		this.date.set(next);
		this.openMeal.set(null);
		try {
			await this.nutrition.loadDay(next);
		} catch (error) {
			console.error(error);
			this.state.set('error');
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

		await this._save(() =>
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
		this.draft = emptyDraft();
		this.openMeal.set(null);
	}

	protected toggleEaten(food: FoodEntry) {
		return this._save(() => this.nutrition.toggleEaten(food.id));
	}

	protected remove(food: FoodEntry) {
		return this._save(() => this.nutrition.removeFood(food.id));
	}

	protected changeWater(ml: number) {
		return this._save(() => this.nutrition.setWater(this.waterMl() + ml));
	}

	protected setGoal(goal: NutritionGoal) {
		return this._save(() => this.nutrition.saveGoal(goal));
	}

	protected async saveWeight() {
		const kg = this.weightInput;

		if (kg === null || kg < WEIGHT_LIMITS.min || kg > WEIGHT_LIMITS.max) {
			return;
		}

		await this._save(() => this._weights.save(this.today, kg));
	}

	private async _save(action: () => Promise<void>) {
		this.saveError.set(false);
		try {
			await action();
		} catch (error) {
			console.error(error);
			this.saveError.set(true);
		}
	}
}

function emptyDraft(): { name: string; kcal: number | null; protein: number | null; carbs: number | null; fat: number | null } {
	return { name: '', kcal: null, protein: null, carbs: null, fat: null };
}
