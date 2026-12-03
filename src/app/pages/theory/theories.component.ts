import { ChangeDetectionStrategy, Component, computed, inject, resource } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslateDirective, TranslateService } from '@wawjs/ngx-translate';
import { StateMessageComponent } from '../../ui/state-message/state-message.component';
import { TheoryFilterService } from '../../feature/theory/theory-filter.service';
import { THEORY_CATALOG, THEORY_TOPICS, loadTheoryTexts } from '../../feature/theory/theory.data';

/** Theory library: every theory grouped by topic. Search and topic come from the URL, set by the topbar filters. */
@Component({
	imports: [RouterLink, StateMessageComponent, TranslateDirective],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		@if (texts(); as t) {
			<div class="py-4">
				@for (group of groups(); track group.id) {
					<section class="mt-10 first:mt-0" [attr.aria-labelledby]="'topic-' + group.id">
						<h2
							class="font-display text-2xl text-[var(--c-text-strong)]"
							[id]="'topic-' + group.id"
						>
							{{ group.title }}
						</h2>
						<ul
							class="mt-4 divide-y divide-[var(--c-border)] overflow-hidden rounded-[var(--radius-card)] border-2 border-[var(--c-border)] bg-[var(--c-bg-secondary)] dark:border"
						>
							@for (item of group.items; track item.slug) {
								<li>
									<a
										class="theme-focus flex items-start gap-4 px-5 py-4 no-underline transition-colors hover:bg-[var(--c-bg-tertiary)]"
										[routerLink]="['/theory', item.slug]"
									>
										<span
											class="mt-0.5 w-8 shrink-0 text-sm font-semibold tabular-nums text-[var(--c-text-muted)]"
										>
											{{ item.n }}
										</span>
										<span class="min-w-0 flex-1">
											<span
												class="block text-base font-semibold leading-snug text-[var(--c-text-strong)]"
											>
												{{ item.title }}
											</span>
											<span
												class="mt-1 line-clamp-2 text-sm leading-6 text-[var(--c-text)]"
											>
												{{ item.short }}
											</span>
										</span>
										<span
											class="material-symbols-outlined mt-0.5 shrink-0 text-[20px] text-[var(--c-text-muted)]"
											aria-hidden="true"
										>
											chevron_right
										</span>
									</a>
								</li>
							}
						</ul>
					</section>
				} @empty {
					<div
						class="mt-10 rounded-[var(--radius-card)] bg-[var(--c-bg-tertiary)] px-5 py-6"
					>
						<p class="text-base font-semibold text-[var(--c-text-strong)]">
							{{ t.ui['empty'] }}
						</p>
						<button class="btn btn-outline btn-sm mt-4" type="button" (click)="reset()">
							{{ t.ui['reset'] }}
						</button>
					</div>
				}
			</div>
		} @else if (loadError()) {
			<app-state-message
				tone="error"
				icon="cloud_off"
				title="Не вдалося завантажити матеріал"
			>
				<button class="btn btn-outline" type="button" (click)="reload()" translate>
					Спробувати ще раз
				</button>
			</app-state-message>
		} @else {
			<app-state-message tone="loading" title="Завантаження…" />
		}
	`,
})
export class TheoriesComponent {
	private readonly _filterService = inject(TheoryFilterService);
	private readonly _route = inject(ActivatedRoute);
	private readonly _language = inject(TranslateService).language;

	protected readonly topics = THEORY_TOPICS;

	private readonly _textsResource = resource({
		params: () => ({ language: this._language() }),
		loader: ({ params }) => loadTheoryTexts(params.language),
	});
	protected readonly loadError = computed(() => !!this._textsResource.error());
	protected reload() {
		this._textsResource.reload();
	}

	protected readonly texts = computed(() =>
		this._textsResource.hasValue() ? this._textsResource.value() : undefined,
	);

	private readonly _params = toSignal(this._route.queryParamMap, {
		initialValue: this._route.snapshot.queryParamMap,
	});
	private readonly _filters = computed(() => this._filterService.read(this._params()));
	protected readonly query = computed(() => this._filters().query);
	protected readonly topic = computed(() => this._filters().topic);

	private readonly _matches = computed(() => {
		const texts = this.texts();
		if (!texts) {
			return [];
		}
		const words = this.query().toLowerCase().split(/\s+/).filter(Boolean);
		return THEORY_CATALOG.map((item) => ({ ...item, ...texts.theories[item.n] })).filter(
			(item) => {
				if (this.topic() && item.topic !== this.topic()) {
					return false;
				}
				const haystack = `${item.n} ${item.title} ${item.short}`.toLowerCase();
				return words.every((word) => haystack.includes(word));
			},
		);
	});

	protected readonly groups = computed(() => {
		const texts = this.texts();
		const matches = this._matches();
		return THEORY_TOPICS.map((id) => ({
			id,
			title: texts?.topics[id] ?? id,
			items: matches.filter((item) => item.topic === id),
		})).filter((group) => group.items.length);
	});

	protected reset(): void {
		this._filterService.apply({ query: '', topic: '' });
	}
}
