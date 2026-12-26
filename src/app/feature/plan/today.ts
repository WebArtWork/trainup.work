import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, inject, PLATFORM_ID, Signal, signal } from '@angular/core';
import { localToday } from './plan.util';

export interface Today {
	/** `YYYY-MM-DD` */
	today: Signal<string>;
	/** Reads the clock again and returns the current day; call it before saving something for today. */
	refresh(): string;
}

/**
 * The current day for a page that can stay open past midnight: checked again when the app becomes
 * visible. `onChange` runs when the day has changed. Call in an injection context.
 */
export function injectToday(onChange?: (today: string, previous: string) => void): Today {
	const today = signal(localToday());
	const refresh = () => {
		const previous = today();
		const current = localToday();

		if (current !== previous) {
			today.set(current);
			onChange?.(current, previous);
		}

		return current;
	};

	if (isPlatformBrowser(inject(PLATFORM_ID))) {
		const document = inject(DOCUMENT);
		const onVisible = () => {
			if (document.visibilityState === 'visible') {
				refresh();
			}
		};

		document.addEventListener('visibilitychange', onVisible);
		inject(DestroyRef).onDestroy(() => document.removeEventListener('visibilitychange', onVisible));
	}

	return { today: today.asReadonly(), refresh };
}
