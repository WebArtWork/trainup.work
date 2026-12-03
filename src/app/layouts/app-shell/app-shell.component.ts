import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { AccountService } from '../../feature/account/account.service';
import { AuthService } from '../../feature/auth/auth.service';
import { CartService } from '../../feature/store/cart.service';
import { TopbarLink } from '../topbar/topbar.component';
import { ExploreFilterService } from '../../feature/exercise/explore-filter.service';
import { TheoryFilterService } from '../../feature/theory/theory-filter.service';
import { PageTitleService } from './page-title.service';
import { environment } from '../../../environments/environment';
import { TopbarComponent } from '../topbar/topbar.component';

const WORKOUT_LINKS: TopbarLink[] = [
	{ icon: 'search', label: 'Вправи', path: '/explore' },
	{ icon: 'calendar_month', label: 'Весь план', path: '/plan' },
	{ icon: 'history', label: 'Історія', path: '/history' },
	{ icon: 'notifications', label: 'Нагадування', path: '/reminders' },
];

const NUTRITION_LINKS: TopbarLink[] = [
	{ icon: 'event_note', label: 'Плани харчування', path: '/nutrition/plans' },
	{
		icon: 'menu_book',
		label: 'Теорії про харчування',
		path: '/theories',
		queryParams: { topic: 'nutrition' },
	},
	// The store is for the website only.
	...(environment.mobile
		? []
		: [{ icon: 'storefront', label: 'Їжа й добавки', path: '/store/food' }]),
];

/** Which filter modal the topbar button opens: `filters: true` on Explore, `'theories'` on the library. */
type FilterKind = 'exercises' | 'theories';

function filterKind(value: unknown): FilterKind | null {
	return value === 'theories' ? 'theories' : value ? 'exercises' : null;
}

/** Signed-in app frame: shared topbar, no marketing footer. */
@Component({
	imports: [RouterOutlet, TopbarComponent],
	template: `
		<div class="flex min-h-screen flex-col">
			<app-topbar
				narrow
				[title]="title()"
				[datePicker]="datePicker()"
				[titleHeading]="heading()"
				[controls]="false"
				[profile]="profile()"
				homeLink="/dashboard"
				[links]="links()"
				[filters]="showFilters()"
				[filterCount]="filterCount()"
				(filtersClick)="openFilters()"
			/>
			<main class="page-wrap page-wrap-narrow flex-1 py-6 sm:py-8">
				<router-outlet />
			</main>
		</div>
	`,
})
export class AppShellComponent {
	private readonly _router = inject(Router);

	private readonly _account = inject(AccountService).profile;
	private readonly _user = inject(AuthService).user;
	/** Topbar avatar: the saved photo, else the one the sign-in provider gives (profiles made before it had none). */
	protected readonly profile = computed(() => {
		const profile = this._account();

		return profile ? { photoUrl: profile.photoUrl || this._user()?.photoURL || null } : null;
	});
	private readonly _filters = inject(ExploreFilterService);
	private readonly _cart = inject(CartService);
	private readonly _theoryFilters = inject(TheoryFilterService);

	private readonly _pageTitle = inject(PageTitleService);

	private readonly _route = toSignal(
		this._router.events.pipe(
			filter((event) => event instanceof NavigationEnd),
			startWith(null),
			map(() => this._leafData()),
		),
		{
			initialValue: {
				title: null as string | null,
				barTitle: false,
				filters: null as FilterKind | null,
				theoryFilterCount: 0,
				topbarLinks: null as string | null,
			},
		},
	);

	/** A page-set title wins over the route's `meta.title`. */
	protected readonly title = computed(() => this._pageTitle.override() ?? this._route().title);
	protected readonly datePicker = this._pageTitle.datePicker;
	/** Quick-action icons in the top bar: store orders and cart, or the Workouts and Nutrition page sections. */
	protected readonly links = computed<TopbarLink[]>(() =>
		this._route().topbarLinks === 'workout'
			? WORKOUT_LINKS
			: this._route().topbarLinks === 'nutrition'
				? NUTRITION_LINKS
				: this._route().topbarLinks === 'store'
					? [
							{ icon: 'fitness_center', label: 'Обладнання', path: '/store' },
							{ icon: 'nutrition', label: 'Їжа й добавки', path: '/store/food' },
							{
								icon: 'receipt_long',
								label: 'Мої замовлення',
								path: '/store/orders',
							},
							{
								icon: 'shopping_cart',
								label: 'Кошик',
								path: '/store/cart',
								badge: this._cart.count(),
							},
						]
					: [],
	);
	protected readonly showFilters = computed(() => this._route().filters !== null);
	protected readonly filterCount = computed(() =>
		this._route().filters === 'theories'
			? this._route().theoryFilterCount
			: this._filters.activeCount(),
	);

	protected openFilters() {
		void (this._route().filters === 'theories'
			? this._theoryFilters.open()
			: this._filters.open());
	}

	/** The bar holds the `<h1>` unless the page renders its own heading. */
	protected readonly heading = computed(
		() => this._route().barTitle || this._pageTitle.override() !== null,
	);

	private _leafData() {
		let route = this._router.routerState.snapshot.root;
		while (route.firstChild) route = route.firstChild;

		return {
			title: (route.data['meta']?.title as string | undefined) ?? null,
			barTitle: !!route.data['barTitle'],
			filters: filterKind(route.data['filters']),
			theoryFilterCount: this._theoryFilters.activeCount(route.queryParamMap),
			topbarLinks: (route.data['topbarLinks'] as string | undefined) ?? null,
		};
	}
}
