import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateDirective } from '@wawjs/ngx-translate';
import {
	DIET_PLANS,
	DIETITIANS,
	DietPlan,
	planAverages,
} from '../../../feature/nutrition/diet-plan.data';
import { NutritionService } from '../../../feature/nutrition/nutrition.service';
import { NUTRITION_GOALS } from '../../../feature/nutrition/nutrition.util';

/** Diet plans grouped by dietitian; opening one shows its days and lets you follow it. */
@Component({
	imports: [RouterLink, TranslateDirective],
	template: `
		<div class="flex flex-col gap-6">
			<header class="flex flex-col gap-2">
				<p class="text-sm leading-6 text-[var(--c-text)]" translate>
					Оберіть план харчування: на кожен день у ньому розписані сніданок, обід, вечеря й перекуси. Страви плану з’являться на сторінці «Харчування», а ви позначатимете, що вже з’їли.
				</p>
			</header>

			@if (activePlanId()) {
				<a class="btn btn-primary btn-block" routerLink="/nutrition">
					<span class="material-symbols-outlined text-[20px]" aria-hidden="true">restaurant</span>
					<span translate>До харчування на сьогодні</span>
				</a>
			}

			@for (group of groups; track group.dietitian.id) {
				<section class="flex flex-col gap-3" [attr.aria-labelledby]="'dietitian-' + group.dietitian.id">
					<div class="flex items-start gap-3">
						<span
							class="surface-inset flex size-12 shrink-0 items-center justify-center rounded-full text-[var(--c-primary-text)]"
							aria-hidden="true"
						>
							<span class="material-symbols-outlined text-[26px]">
								{{ group.dietitian.id === 'female' ? 'face_3' : 'face_6' }}
							</span>
						</span>
						<div>
							<h2
								[id]="'dietitian-' + group.dietitian.id"
								class="font-display text-xl text-[var(--c-text-strong)]"
								[translate]="group.dietitian.title"
							>
								{{ group.dietitian.title }}
							</h2>
							<p class="text-sm leading-6 text-[var(--c-text)]" [translate]="group.dietitian.bio">
								{{ group.dietitian.bio }}
							</p>
						</div>
					</div>

					<ul class="flex flex-col gap-3">
						@for (item of group.plans; track item.plan.id) {
							<li>
								<a
									class="surface theme-interactive theme-focus flex flex-col gap-2 p-4"
									[class.border-2]="item.plan.id === activePlanId()"
									[class.border-[var(--c-primary)]]="item.plan.id === activePlanId()"
									[routerLink]="['/nutrition/plans', item.plan.id]"
								>
									<span class="flex flex-wrap items-center gap-2">
										<span class="flex-1 font-semibold text-[var(--c-text-strong)]" [translate]="item.plan.title">
											{{ item.plan.title }}
										</span>
										@if (item.plan.id === activePlanId()) {
											<span class="chip chip-success" translate>Ваш план</span>
										}
										<span class="chip" [translate]="item.goal">{{ item.goal }}</span>
									</span>
									<span class="text-sm leading-6 text-[var(--c-text)]" [translate]="item.plan.summary">
										{{ item.plan.summary }}
									</span>
									<span class="text-xs text-[var(--c-text-muted)]">
										~{{ item.averages.kcal }} <span translate>ккал</span> ·
										<span translate>Б</span> {{ item.averages.protein }} ·
										<span translate>В</span> {{ item.averages.carbs }} ·
										<span translate>Ж</span> {{ item.averages.fat }} ·
										{{ item.plan.days.length }} <span translate>днів</span>
									</span>
								</a>
							</li>
						}
					</ul>
				</section>
			}
		</div>
	`,
})
export class DietPlansComponent {
	private readonly _nutrition = inject(NutritionService);

	protected readonly activePlanId = this._nutrition.activePlanId;
	protected readonly groups = DIETITIANS.map((dietitian) => ({
		dietitian,
		plans: DIET_PLANS.filter((plan) => plan.dietitian === dietitian.id).map((plan) => planCard(plan)),
	}));

	constructor() {
		// Only marks the active plan; the list works without it.
		this._nutrition.ensureSettings().catch((error: unknown) => console.error(error));
	}
}

function planCard(plan: DietPlan) {
	return {
		plan,
		averages: planAverages(plan),
		goal: NUTRITION_GOALS.find((goal) => goal.value === plan.goal)?.label ?? '',
	};
}
