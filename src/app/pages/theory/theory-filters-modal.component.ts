import { Component, computed, inject, resource, signal } from '@angular/core';
import { TranslateDirective, TranslateService } from '@wawjs/ngx-translate';
import { TheoryFilters, TheoryFilterService } from '../../feature/theory/theory-filter.service';
import { THEORY_TOPICS, loadTheoryTexts } from '../../feature/theory/theory.data';
import { OptionPillComponent } from '../../ui/option-pill/option-pill.component';

/** Theory search and topic, shown inside the ngx-ui modal. Edits a draft; Apply and Clear close it. */
@Component({
	imports: [OptionPillComponent, TranslateDirective],
	template: `
		<div class="flex flex-col gap-5 p-1">
			<h2 id="theory-filters-title" class="font-display text-xl text-[var(--c-text-strong)]" translate>
				Фільтри
			</h2>

			@if (ui(); as ui) {
				<label class="relative block">
					<span class="sr-only">{{ ui['searchLabel'] }}</span>
					<span
						class="material-symbols-outlined pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[20px] text-[var(--c-text-muted)]"
						aria-hidden="true"
					>
						search
					</span>
					<input
						class="field min-h-12 w-full pl-12"
						type="search"
						autocomplete="off"
						[placeholder]="ui['searchPlaceholder']"
						[value]="draft().query"
						(input)="patch({ query: $any($event.target).value })"
						(keydown.enter)="apply()"
					/>
				</label>

				<div class="flex flex-wrap gap-2" role="group" [attr.aria-label]="ui['topicLabel']">
					<button
						type="button"
						appOptionPill
						[label]="ui['allTopics']"
						[translateLabel]="false"
						[selected]="!draft().topic"
						(click)="patch({ topic: '' })"
					></button>
					@for (id of topics; track id) {
						<button
							type="button"
							appOptionPill
							[label]="topicTitles()[id] ?? id"
							[translateLabel]="false"
							[selected]="draft().topic === id"
							(click)="patch({ topic: id })"
						></button>
					}
				</div>
			}

			<div class="flex gap-3">
				<button class="btn btn-outline flex-1" type="button" (click)="clear()" translate>
					Очистити
				</button>
				<button class="btn btn-primary flex-1" type="button" (click)="apply()" translate>
					Застосувати
				</button>
			</div>
		</div>
	`,
})
export class TheoryFiltersModalComponent {
	private readonly _filters = inject(TheoryFilterService);
	private readonly _language = inject(TranslateService).language;

	/** Set by ngx-ui's ModalService when this component is opened as a modal. */
	close: () => void = () => undefined;

	protected readonly topics = THEORY_TOPICS;
	protected readonly draft = signal<TheoryFilters>(this._filters.current());

	private readonly _texts = resource({
		params: () => ({ language: this._language() }),
		loader: ({ params }) => loadTheoryTexts(params.language),
	});
	protected readonly ui = computed(() => (this._texts.hasValue() ? this._texts.value().ui : undefined));
	protected readonly topicTitles = computed(() =>
		this._texts.hasValue() ? this._texts.value().topics : ({} as Record<string, string>),
	);

	protected patch(change: Partial<TheoryFilters>) {
		this.draft.update((draft) => ({ ...draft, ...change }));
	}

	protected apply() {
		this._filters.apply(this.draft());
		this.close();
	}

	protected clear() {
		this._filters.apply({ query: '', topic: '' });
		this.close();
	}
}
