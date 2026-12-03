import { Component, computed, DestroyRef, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { PageTitleService } from '../../../layouts/app-shell/page-title.service';
import { ExerciseCatalogService } from '../../../feature/exercise/exercise-catalog.service';
import { injectSuitability } from '../../../feature/exercise/exercise-suitability';
import {
	CATEGORY_LABELS,
	EXCLUSION_REASONS,
	MOVEMENT_PATTERN_LABELS,
	MUSCLE_LABELS,
} from '../../../feature/plan/plan.const';
import { FITNESS_LEVEL_OPTIONS } from '../../../feature/profile/profile.const';
import { EQUIPMENT_OPTIONS } from '../../../feature/training-setup/training-setup.const';
import { injectLocale } from '../../../feature/plan/locale';
import { formatPlanDate } from '../../../feature/plan/plan.util';
import { usesExternalLoad, weightProgress } from '../../../feature/workout-session/exercise-load.util';
import { WorkoutSessionService } from '../../../feature/workout-session/workout-session.service';
import { ExerciseImageComponent } from '../../../ui/exercise-image/exercise-image.component';
import { StateMessageComponent } from '../../../ui/state-message/state-message.component';

@Component({
	imports: [ExerciseImageComponent, RouterLink, StateMessageComponent, TranslateDirective],
	templateUrl: './exercise-detail.component.html',
})
export class ExerciseDetailComponent {
	private readonly _catalog = inject(ExerciseCatalogService);
	private readonly _suitability = injectSuitability();
	private readonly _sessions = inject(WorkoutSessionService);
	private readonly _locale = injectLocale();
	private readonly _route = inject(ActivatedRoute).snapshot;
	private readonly _id = this._route.paramMap.get('id');
	/** The trainer whose card opened this page, so the picture matches the list. */
	protected readonly trainer = ((value) => (value === 'female' || value === 'male' ? value : null))(
		this._route.queryParamMap.get('trainer'),
	);

	protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
	protected readonly exercise = computed(() => this._catalog.byId().get(this._id ?? '') ?? null);
	/** Heaviest set of the last sessions with this exercise, newest first (weighted exercises only). */
	protected readonly progress = computed(() => {
		const exercise = this.exercise();

		return exercise && usesExternalLoad(exercise)
			? weightProgress(this._sessions.history(), exercise.id).reverse().slice(0, 8)
			: [];
	});
	protected readonly bestKg = computed(() =>
		this.progress().reduce((best, point) => Math.max(best, point.topKg), 0),
	);
	protected readonly reasons = computed(() => {
		const exercise = this.exercise();

		return exercise
			? this._suitability(exercise).map((reason) => ({ reason, ...EXCLUSION_REASONS[reason] }))
			: [];
	});
	protected readonly facts = computed(() => {
		const exercise = this.exercise();

		if (!exercise) {
			return null;
		}

		const equipmentLabel = (type: string) =>
			EQUIPMENT_OPTIONS.find((option) => option.value === type)?.label ?? type;

		return {
			category: CATEGORY_LABELS[exercise.category],
			pattern: MOVEMENT_PATTERN_LABELS[exercise.movementPattern],
			level: FITNESS_LEVEL_OPTIONS.find((option) => option.value === exercise.fitnessLevel)!.label,
			muscles: [...new Set([...exercise.primaryMuscles, ...exercise.secondaryMuscles])].map(
				(muscle) => MUSCLE_LABELS[muscle],
			),
			/** Each group is "any of"; groups are all required. */
			equipment: exercise.equipmentRequired.map((group) => group.anyOf.map(equipmentLabel)),
			space: exercise.minimumSpace,
		};
	});

	protected dateLabel(date: string): string {
		return formatPlanDate(date, this._locale());
	}

	constructor() {
		const pageTitle = inject(PageTitleService);

		effect(() => pageTitle.set(this.exercise()?.name ?? null));
		inject(DestroyRef).onDestroy(() => pageTitle.set(null));

		// Progress is extra; the page works without it.
		this._sessions.loadHistory().catch((error: unknown) => console.error(error));
		this._catalog.ensureLoaded().then(
			() => this.state.set('ready'),
			() => this.state.set('error'),
		);
	}
}
