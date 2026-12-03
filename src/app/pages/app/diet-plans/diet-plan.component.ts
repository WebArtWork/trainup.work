import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslateDirective } from '@wawjs/ngx-translate';
import {
	findDietitian,
	findDietPlan,
	planAverages,
	planDayLines,
} from '../../../feature/nutrition/diet-plan.data';
import { NutritionService } from '../../../feature/nutrition/nutrition.service';
import { MEAL_SLOTS, NUTRITION_GOALS, sumMacros } from '../../../feature/nutrition/nutrition.util';
import { StateMessageComponent } from '../../../ui/state-message/state-message.component';

/** One diet plan: who made it, its daily averages, tips, the menu for each day, and Start. */
@Component({
	imports: [RouterLink, StateMessageComponent, TranslateDirective],
	template: `
		<div class="flex flex-col gap-5">
			@if (plan(); as plan) {
				<header class="flex flex-col gap-2">
					<p class="text-sm font-semibold text-[var(--c-primary-text)]">
						<span [translate]="dietitianTitle()">{{ dietitianTitle() }}</span> ·
						<span [translate]="goalLabel()">{{ goalLabel() }}</span>
					</p>
					<h1
						class="font-display text-2xl text-[var(--c-text-strong)]"
						[translate]="plan.title"
					>
						{{ plan.title }}
					</h1>
					<p class="text-sm leading-6 text-[var(--c-text)]" [translate]="plan.summary">
						{{ plan.summary }}
					</p>
				</header>

				<dl class="surface grid grid-cols-4 gap-2 p-4 text-center">
					@for (fact of averageFacts(); track fact.label) {
						<div>
							<dt class="text-xs text-[var(--c-text-muted)]" [translate]="fact.label">
								{{ fact.label }}
							</dt>
							<dd class="font-display text-lg text-[var(--c-text-strong)]">
								{{ fact.value }}
							</dd>
						</div>
					}
				</dl>
				<p class="-mt-3 text-xs text-[var(--c-text-muted)]" translate>
					У середньому за день.
				</p>

				@if (isActive()) {
					<div class="flex flex-col gap-3 sm:flex-row">
						<a class="btn btn-primary btn-lg flex-1" routerLink="/nutrition">
							<span class="material-symbols-outlined text-[22px]" aria-hidden="true"
								>restaurant</span
							>
							<span translate>До харчування на сьогодні</span>
						</a>
						<button
							class="btn btn-outline btn-lg"
							type="button"
							[disabled]="saving()"
							(click)="stop()"
							translate
						>
							Завершити план
						</button>
					</div>
				} @else {
					<button
						class="btn btn-primary btn-lg btn-block"
						type="button"
						[disabled]="saving()"
						[attr.aria-busy]="saving()"
						(click)="start()"
					>
						<span class="material-symbols-outlined text-[22px]" aria-hidden="true"
							>play_arrow</span
						>
						<span translate>Почати цей план</span>
					</button>
					@if (otherActive()) {
						<p class="-mt-2 text-xs text-[var(--c-text-muted)]" translate>
							Цей план замінить ваш поточний план харчування.
						</p>
					}
				}

				@if (saveError()) {
					<p
						class="surface border-2 border-[var(--c-error)] p-4 text-sm text-[var(--c-error)]"
						role="alert"
						translate
					>
						Не вдалося зберегти. Перевірте з’єднання та спробуйте ще раз.
					</p>
				}

				<section class="flex flex-col gap-3" aria-labelledby="plan-menu">
					<h2
						id="plan-menu"
						class="font-display text-xl text-[var(--c-text-strong)]"
						translate
					>
						Меню на тиждень
					</h2>
					<div
						class="surface-inset grid gap-1 p-1"
						[style.grid-template-columns]="
							'repeat(' + plan.days.length + ', minmax(0, 1fr))'
						"
						role="group"
						[translate]="{ ariaLabel: 'Дні плану' }"
					>
						@for (day of plan.days; track $index) {
							<button
								class="theme-interactive theme-focus min-h-11 rounded-[calc(var(--radius-card)*0.6)] text-sm font-semibold"
								[class]="
									selectedDay() === $index
										? 'surface text-[var(--c-text-strong)]'
										: 'text-[var(--c-text-muted)]'
								"
								type="button"
								[attr.aria-pressed]="selectedDay() === $index"
								(click)="selectedDay.set($index)"
							>
								{{ $index + 1 }}
							</button>
						}
					</div>
					<p class="text-sm text-[var(--c-text)]">
						<span translate>День</span> {{ selectedDay() + 1 }} · {{ dayTotals().kcal }}
						<span translate>ккал</span> · <span translate>Б</span>
						{{ round(dayTotals().protein) }} · <span translate>В</span>
						{{ round(dayTotals().carbs) }} · <span translate>Ж</span>
						{{ round(dayTotals().fat) }}
					</p>

					@for (meal of meals(); track meal.value) {
						<article
							class="surface flex flex-col gap-2 p-4"
							[attr.aria-labelledby]="'plan-meal-' + meal.value"
						>
							<h3
								[id]="'plan-meal-' + meal.value"
								class="flex items-center gap-2 font-semibold text-[var(--c-text-strong)]"
							>
								<span
									class="material-symbols-outlined text-[22px] text-[var(--c-primary-text)]"
									aria-hidden="true"
								>
									{{ meal.icon }}
								</span>
								<span class="flex-1" [translate]="meal.label">{{
									meal.label
								}}</span>
								<span class="text-sm font-normal text-[var(--c-text-muted)]">
									{{ meal.kcal }} <span translate>ккал</span>
								</span>
							</h3>
							<ul class="flex flex-col gap-1 text-sm">
								@for (line of meal.lines; track $index) {
									<li
										class="flex justify-between gap-3 border-t border-[var(--c-border)] pt-1.5"
									>
										<span class="text-[var(--c-text-strong)]">
											<span [translate]="line.food.name">{{
												line.food.name
											}}</span>
											<span class="text-[var(--c-text-muted)]">
												·
												@if (line.qty !== 1) {
													{{ line.qty }} ×
												}
												<span [translate]="line.food.portion">{{
													line.food.portion
												}}</span>
											</span>
										</span>
										<span class="shrink-0 text-[var(--c-text-muted)]"
											>{{ line.kcal }} <span translate>ккал</span></span
										>
									</li>
								}
							</ul>
						</article>
					}
				</section>

				@if (plan.tips.length) {
					<section class="surface flex flex-col gap-2 p-4" aria-labelledby="plan-tips">
						<h2
							id="plan-tips"
							class="font-display text-xl text-[var(--c-text-strong)]"
							translate
						>
							Поради дієтолога
						</h2>
						<ul
							class="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-6 text-[var(--c-text)]"
						>
							@for (tip of plan.tips; track tip) {
								<li [translate]="tip">{{ tip }}</li>
							}
						</ul>
					</section>
				}

				<p class="text-xs leading-5 text-[var(--c-text-muted)]" translate>
					Це загальний план для здорових дорослих. Якщо у вас є захворювання, алергія,
					вагітність або розлад харчової поведінки, порадьтеся з лікарем чи дієтологом.
				</p>
			} @else {
				<app-state-message
					icon="search_off"
					title="План не знайдено"
					text="Можливо, посилання застаріле."
				>
					<a class="btn btn-primary mt-4" routerLink="/nutrition/plans" translate
						>До планів харчування</a
					>
				</app-state-message>
			}
		</div>
	`,
})
export class DietPlanComponent {
	private readonly _nutrition = inject(NutritionService);
	private readonly _router = inject(Router);

	protected readonly plan = signal(
		findDietPlan(inject(ActivatedRoute).snapshot.paramMap.get('id')) ?? null,
	);
	protected readonly selectedDay = signal(0);
	protected readonly saving = signal(false);
	protected readonly saveError = signal(false);

	protected readonly isActive = computed(
		() => this._nutrition.activePlanId() === this.plan()?.id,
	);
	protected readonly otherActive = computed(
		() => !!this._nutrition.activePlanId() && !this.isActive(),
	);
	protected readonly dietitianTitle = computed(() => {
		const plan = this.plan();

		return (plan && findDietitian(plan.dietitian)?.title) ?? '';
	});
	protected readonly goalLabel = computed(
		() => NUTRITION_GOALS.find((goal) => goal.value === this.plan()?.goal)?.label ?? '',
	);
	protected readonly averageFacts = computed(() => {
		const plan = this.plan();
		const averages = plan ? planAverages(plan) : null;

		return averages
			? [
					{ label: 'ккал', value: averages.kcal },
					{ label: 'Білки, г', value: averages.protein },
					{ label: 'Вуглеводи, г', value: averages.carbs },
					{ label: 'Жири, г', value: averages.fat },
				]
			: [];
	});
	private readonly _lines = computed(() => {
		const day = this.plan()?.days[this.selectedDay()];

		return day ? planDayLines(day) : [];
	});
	protected readonly dayTotals = computed(() => sumMacros(this._lines()));
	protected readonly meals = computed(() =>
		MEAL_SLOTS.map((meal) => {
			const lines = this._lines().filter((line) => line.meal === meal.value);

			return { ...meal, lines, kcal: sumMacros(lines).kcal };
		}).filter((meal) => meal.lines.length),
	);

	constructor() {
		this._nutrition.ensureSettings().catch((error: unknown) => console.error(error));
	}

	protected round(value: number): number {
		return Math.round(value);
	}

	protected async start() {
		const plan = this.plan();

		if (plan && (await this._save(() => this._nutrition.startPlan(plan.id)))) {
			await this._router.navigateByUrl('/nutrition');
		}
	}

	protected async stop() {
		await this._save(() => this._nutrition.stopPlan());
	}

	private async _save(action: () => Promise<void>): Promise<boolean> {
		this.saving.set(true);
		this.saveError.set(false);
		try {
			await action();
			return true;
		} catch (error) {
			console.error(error);
			this.saveError.set(true);
			return false;
		} finally {
			this.saving.set(false);
		}
	}
}
