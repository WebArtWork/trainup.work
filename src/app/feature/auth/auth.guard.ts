import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AccountService } from '../account/account.service';
import { AuthService } from './auth.service';

export const APP_PATHS = {
	signIn: '/sign-in',
	onboarding: '/onboarding',
	home: '/dashboard',
};

const RETURN_URL_KEY = 'trainup.returnUrl';

/** Where to go after signing in, for flows that start signed out (connecting an AI assistant). */
export function takeReturnUrl(): string | null {
	try {
		const url = sessionStorage.getItem(RETURN_URL_KEY);

		sessionStorage.removeItem(RETURN_URL_KEY);

		return url?.startsWith('/connect') ? url : null;
	} catch {
		return null;
	}
}

/** Signed-in users only; loads the account so later guards can check onboarding. */
export const authGuard: CanActivateFn = async (_route, state) => {
	const router = inject(Router);
	const accountService = inject(AccountService);
	const user = await inject(AuthService).whenReady();

	if (!user) {
		if (state.url.startsWith('/connect')) {
			try {
				sessionStorage.setItem(RETURN_URL_KEY, state.url);
			} catch {
				// Storage can be blocked; the user then lands on Today and retries from the assistant.
			}
		}

		return router.parseUrl(APP_PATHS.signIn);
	}

	await accountService.ensureLoaded(user);

	return true;
};

/**
 * Public pages inside the app layout (theories): open to everyone, but a signed-in user's account
 * is loaded so the top bar and tabs show it. Never blocks, and does nothing on the server.
 */
export const accountIfSignedInGuard: CanActivateFn = async () => {
	// inject() only works before the first await.
	const accountService = inject(AccountService);
	const user = await inject(AuthService).whenReady();

	if (user) {
		await accountService
			.ensureLoaded(user)
			.catch((error: unknown) => console.error(error));
	}

	return true;
};

/** Sign-in page: signed-in users skip straight into the app. */
export const guestGuard: CanActivateFn = async () => {
	const router = inject(Router);
	const user = await inject(AuthService).whenReady();

	return user ? router.parseUrl(APP_PATHS.home) : true;
};

/** Tabbed app pages: require completed onboarding. Run after `authGuard`. */
export const onboardedGuard: CanActivateFn = () =>
	inject(AccountService).isOnboarded() ? true : inject(Router).parseUrl(APP_PATHS.onboarding);

/** Onboarding wizard: only until it has been completed. Run after `authGuard`. */
export const needsOnboardingGuard: CanActivateFn = () =>
	inject(AccountService).isOnboarded() ? inject(Router).parseUrl(APP_PATHS.home) : true;
