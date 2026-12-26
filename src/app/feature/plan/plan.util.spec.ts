import { describe, expect, it } from 'vitest';
import { newestPlan } from './plan.util';

const plan = (id: string, millis: number | null) => ({
	id,
	createdAt: millis === null ? null : { toMillis: () => millis },
});

describe('newestPlan', () => {
	it('picks the latest of several active plans', () => {
		expect(newestPlan([plan('a', 10), plan('b', 30), plan('c', 20)])?.id).toBe('b');
	});

	it('returns null without plans and accepts a plan without a date', () => {
		expect(newestPlan([])).toBeNull();
		expect(newestPlan([plan('a', null), plan('b', 5)])?.id).toBe('b');
	});
});
