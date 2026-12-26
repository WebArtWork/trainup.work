import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injector, PLATFORM_ID, runInInjectionContext } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { injectToday } from './today';

describe('injectToday', () => {
	const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
	const onChange = vi.fn();
	const create = () =>
		runInInjectionContext(
			Injector.create({
				providers: [
					{ provide: DOCUMENT, useValue: page },
					{ provide: PLATFORM_ID, useValue: 'browser' },
					{ provide: DestroyRef, useValue: { onDestroy: () => undefined } },
				],
			}),
			() => injectToday(onChange),
		);

	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date(2026, 11, 1, 23, 50));
		onChange.mockClear();
	});
	afterEach(() => vi.useRealTimers());

	it('moves to the new day when the app becomes visible after midnight', () => {
		const day = create();

		vi.setSystemTime(new Date(2026, 11, 2, 0, 5));
		expect(day.today()).toBe('2026-12-01');

		page.dispatchEvent(new Event('visibilitychange'));
		expect(day.today()).toBe('2026-12-02');
		expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-12-02', '2026-12-01');
	});

	it('gives the current day before saving and stays quiet on the same day', () => {
		const day = create();

		expect(day.refresh()).toBe('2026-12-01');
		expect(onChange).not.toHaveBeenCalled();

		vi.setSystemTime(new Date(2026, 11, 2, 0, 5));
		expect(day.refresh()).toBe('2026-12-02');
	});
});
