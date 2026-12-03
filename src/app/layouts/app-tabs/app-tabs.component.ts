import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, inject, PLATFORM_ID } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../feature/auth/auth.service';
import { OfflineBannerComponent } from '../../ui/offline-banner/offline-banner.component';
import { ExerciseCatalogService } from '../../feature/exercise/exercise-catalog.service';
import { PlanService } from '../../feature/plan/plan.service';
import { ReminderService } from '../../feature/reminder/reminder.service';

interface AppTab {
	path: string;
	label: string;
	icon: string;
}

/** Bottom navigation for the main app pages (README §7). */
@Component({
	imports: [OfflineBannerComponent, RouterLink, RouterLinkActive, RouterOutlet, TranslateDirective],
	template: `
		<app-offline-banner />
		<div class="pb-28">
			<router-outlet />
		</div>

		<nav
			class="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2"
			[translate]="{ ariaLabel: 'Основна навігація' }"
		>
			<ul
				class="surface-raised mx-auto grid max-w-md gap-1 p-1.5 dark:bg-[var(--c-bg-secondary)]/85 dark:backdrop-blur-xl"
				[style.grid-template-columns]="'repeat(' + tabs.length + ', minmax(0, 1fr))'"
			>
				@for (tab of tabs; track tab.path) {
					<li>
						<a
							class="theme-interactive theme-focus flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[calc(var(--radius-card)*0.7)] text-[0.7rem] font-semibold text-[var(--c-text-muted)] hover:text-[var(--c-text-strong)]"
							[routerLink]="tab.path"
							routerLinkActive="!bg-[var(--c-sun)] !text-[var(--c-sun-ink)] dark:!bg-[color:color-mix(in_srgb,var(--c-primary)_24%,transparent)] dark:!text-[var(--c-primary-text)]"
							ariaCurrentWhenActive="page"
						>
							<span class="material-symbols-outlined text-[24px]" aria-hidden="true">
								{{ tab.icon }}
							</span>
							<span [translate]="tab.label">{{ tab.label }}</span>
						</a>
					</li>
				}
			</ul>
		</nav>
	`,
})
export class AppTabsComponent {
	// Exercises, the full plan, history and reminders open from the Workouts page.
	protected readonly tabs: AppTab[] = [
		{ path: '/theories', label: 'Теорії', icon: 'menu_book' },
		// The store is for the website only; mobile builds leave it out.
		...(environment.mobile ? [] : [{ path: '/store', label: 'Магазин', icon: 'storefront' }]),
		{ path: '/nutrition', label: 'Харчування', icon: 'restaurant' },
		{ path: '/workout', label: 'Тренування', icon: 'exercise' },
	];

	constructor() {
		// Theory pages show the tabs to signed-out visitors and are prerendered on the server; the
		// reminders and plan refresh below are for a signed-in user in the browser only.
		if (!isPlatformBrowser(inject(PLATFORM_ID)) || !inject(AuthService).user()) {
			return;
		}

		// In-browser workout reminders run while the signed-in app is open.
		const reminders = inject(ReminderService);

		reminders.ensureLoaded().catch((error: unknown) => console.error(error));
		inject(DestroyRef).onDestroy(() => reminders.stop());

		// The AI assistant edits the plan and custom exercises on the server; pick the changes up
		// when the user comes back to the app.
		const plan = inject(PlanService);
		const catalog = inject(ExerciseCatalogService);
		const onVisible = () => {
			if (document.visibilityState === 'visible') {
				Promise.all([plan.refresh(), catalog.refresh()]).catch((error: unknown) =>
					console.error(error),
				);
			}
		};

		document.addEventListener('visibilitychange', onVisible);
		inject(DestroyRef).onDestroy(() =>
			document.removeEventListener('visibilitychange', onVisible),
		);
	}
}
