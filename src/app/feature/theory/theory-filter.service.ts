import { inject, Service } from '@angular/core';
import { ParamMap, Router } from '@angular/router';
import { ModalService } from '@wawjs/ngx-ui';
import { THEORY_TOPICS } from './theory.data';

export interface TheoryFilters {
	query: string;
	topic: string;
}

/**
 * Search and topic for the theory library. They live in the URL (`?q=`, `?topic=`) so links such as
 * `/theories?topic=nutrition` work; the topbar button opens the modal that edits them.
 */
@Service()
export class TheoryFilterService {
	private readonly _modal = inject(ModalService);
	private readonly _router = inject(Router);

	/** Reads the filters from query params; unknown topics count as "all". */
	read(params: ParamMap): TheoryFilters {
		const topic = params.get('topic') ?? '';

		return { query: params.get('q') ?? '', topic: THEORY_TOPICS.includes(topic) ? topic : '' };
	}

	/** Number of active filters, for the badge on the topbar button. */
	activeCount(params: ParamMap): number {
		const { query, topic } = this.read(params);

		return [query.trim(), topic].filter(Boolean).length;
	}

	current(): TheoryFilters {
		let route = this._router.routerState.snapshot.root;
		while (route.firstChild) route = route.firstChild;

		return this.read(route.queryParamMap);
	}

	apply(filters: TheoryFilters) {
		void this._router.navigate(['/theories'], {
			queryParams: { q: filters.query.trim() || null, topic: filters.topic || null },
			replaceUrl: true,
		});
	}

	async open() {
		const { TheoryFiltersModalComponent } = await import(
			'../../pages/theory/theory-filters-modal.component'
		);

		this._modal.show({
			component: TheoryFiltersModalComponent,
			size: 'small',
			ariaLabelledBy: 'theory-filters-title',
		});
	}
}
