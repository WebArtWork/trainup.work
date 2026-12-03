import { Service, signal } from '@angular/core';

/** A day picker shown among the topbar icons; tapping it opens the native date picker. */
export interface TitleDatePicker {
	/** YYYY-MM-DD */
	value: string;
	/** Day of month and short month in the UI language, for the icon. */
	day: string;
	month: string;
	/** Full date for screen readers, e.g. `четвер, 3 грудня`. */
	label: string;
	select: (date: string) => void;
}

/** Lets a page put a data-driven title (e.g. an exercise name) in the app topbar. */
@Service()
export class PageTitleService {
	readonly override = signal<string | null>(null);
	readonly datePicker = signal<TitleDatePicker | null>(null);

	set(title: string | null) {
		this.override.set(title);
	}
}
