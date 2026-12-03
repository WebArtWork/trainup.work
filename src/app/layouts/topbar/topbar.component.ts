import { booleanAttribute, Component, inject, input, output, signal } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import type { TitleDatePicker } from '../app-shell/page-title.service';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { CompanyService } from '../../feature/company/company.service';
import { PreferencesControlsComponent } from '../../ui/preferences-controls/preferences-controls.component';

export interface TopbarLink {
	icon: string;
	label: string;
	path: string;
	queryParams?: Record<string, string>;
	badge?: number;
}

@Component({
	selector: 'app-topbar',
	imports: [NgOptimizedImage, PreferencesControlsComponent, RouterLink, RouterLinkActive, TranslateDirective],
	templateUrl: './topbar.component.html',
	styleUrl: './topbar.component.scss',
})
export class TopbarComponent {
	/** YYYY-MM-DD moved by whole days (UTC math, so no time-zone or DST drift). */
	protected shiftDay(date: string, days: number): string {
		const next = new Date(`${date}T12:00:00Z`);

		next.setUTCDate(next.getUTCDate() + days);

		return next.toISOString().slice(0, 10);
	}

	protected openPicker(input: HTMLInputElement) {
		try {
			input.showPicker();
		} catch {
			// Older browsers: focusing the field still lets people type a date.
			input.focus();
		}
	}

	private readonly _companyService = inject(CompanyService);

	/** Show the signed-in user's profile button (app pages); the value is the avatar URL. */
	readonly profile = input<{ photoUrl?: string | null } | null>(null);
	/** A photo URL that failed to load (expired or rate-limited); the person icon shows instead. */
	protected readonly brokenPhoto = signal<string | null>(null);

	/** Show the "open app" call to action (marketing pages). */
	readonly cta = input(false, { transform: booleanAttribute });

	/** Show the language and theme controls (marketing pages; the app has them in the profile). */
	readonly controls = input(true, { transform: booleanAttribute });

	/** Page heading shown in the bar (signed-in app pages). */
	readonly title = input<string | null>(null);
	/** Shown with a date title: tapping it opens the native date picker. */
	readonly datePicker = input<TitleDatePicker | null>(null);

	/** Render the title as the page `<h1>`; otherwise the page has its own heading. */
	readonly titleHeading = input(false, { transform: booleanAttribute });

	/** Show the filter button (the exercise list); `filterCount` is the badge. */
	readonly filters = input(false, { transform: booleanAttribute });
	readonly filterCount = input(0);
	readonly filtersClick = output<void>();

	/** Where the logo leads: the site root on marketing pages, the dashboard inside the app. */
	readonly homeLink = input('/');

	/** Match the app's content column width instead of the marketing container. */
	readonly narrow = input(false, { transform: booleanAttribute });

	/** Icon links shown next to the profile button on pages that need quick actions. */
	readonly links = input<TopbarLink[]>([]);

	protected readonly company = this._companyService.company;
}
