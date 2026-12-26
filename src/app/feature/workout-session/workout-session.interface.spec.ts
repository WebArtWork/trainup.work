import { describe, expect, it } from 'vitest';
import { SESSION_MAX_DURATION_SECONDS, sessionDuration } from './workout-session.interface';

const start = new Date('2026-12-01T10:00:00Z');

describe('sessionDuration', () => {
	it('counts whole seconds', () => {
		expect(sessionDuration(start, new Date('2026-12-01T10:45:00.400Z'))).toBe(2700);
	});

	it('stays inside the limit of firestore.rules when the workout was left open', () => {
		expect(sessionDuration(start, new Date('2026-12-02T09:00:00Z'))).toBe(SESSION_MAX_DURATION_SECONDS);
	});

	it('is never negative after a clock change', () => {
		expect(sessionDuration(start, new Date('2026-12-01T09:00:00Z'))).toBe(0);
	});
});
