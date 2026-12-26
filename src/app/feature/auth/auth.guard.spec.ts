import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { RedirectCommand, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AccountService } from '../account/account.service';
import { authGuard } from './auth.guard';
import { AuthService } from './auth.service';

vi.mock('../account/account.service', () => ({ AccountService: class {} }));
vi.mock('./auth.service', () => ({ AuthService: class {} }));

function runGuard(ensureLoaded: () => Promise<void>) {
	const injector = Injector.create({
		providers: [
			{ provide: AuthService, useValue: { whenReady: async () => ({ uid: 'u1' }) } },
			{ provide: AccountService, useValue: { ensureLoaded } },
			{
				provide: Router,
				useValue: { createUrlTree: (path: string[], extras: object) => ({ path, ...extras }) },
			},
		],
	});

	return runInInjectionContext(injector, () => authGuard({} as never, { url: '/workout/3' } as never));
}

describe('authGuard', () => {
	it('lets a signed-in user in once the account is loaded', async () => {
		expect(await runGuard(async () => undefined)).toBe(true);
	});

	it('opens the retry page, not onboarding, when the account cannot be loaded', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);

		const result = (await runGuard(() => Promise.reject(new Error('offline')))) as RedirectCommand;

		expect(result).toBeInstanceOf(RedirectCommand);
		expect(result.redirectTo).toEqual({ path: ['/offline'], queryParams: { to: '/workout/3' } });
		expect(result.navigationBehaviorOptions).toEqual({ skipLocationChange: true });
	});
});
