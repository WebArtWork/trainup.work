import { inject } from '@angular/core';
import { CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { AccountService } from '../account/account.service';
import { AuthService } from './auth.service';
import { RETURN_URL_STORAGE_KEY } from './personal-storage.util';

export const APP_PATHS = {
	signIn: '/sign-in',
	onboarding: '/onboarding',
	home: '/dashboard',
	offline: '/offline',
};

/** Where to go after signing in, for flows that start signed out (connecting an AI assistant). */
export function takeReturnUrl(): string | null {
	try {
		const url = sessionStorage.getItem(RETURN_URL_STORAGE_KEY);

		sessionStorage.removeItem(RETURN_URL_STORAGE_KEY);

		return url?.startsWith('/connect') ? url : null;
	} catch {
		return null;
	}
}

/**
 * Signed-in users only; loads the account so later guards can check onboarding. When it can't be
 * loaded (no connection), the retry page opens instead: without the account nobody can tell a new
 * user from one who finished onboarding. The address bar keeps the page the user asked for.
 */
export const authGuard: CanActivateFn = async (_route, state) => {
	const router = inject(Router);
	const accountService = inject(AccountService);
	const user = await inject(AuthService).whenReady();

	if (!user) {
		if (state.url.startsWith('/connect')) {
			try {
				sessionStorage.setItem(RETURN_URL_STORAGE_KEY, state.url);
			} catch {
				// Storage can be blocked; the user then lands on Today and retries from the assistant.
			}
		}

		return router.parseUrl(APP_PATHS.signIn);
	}

	try {
		await accountService.ensureLoaded(user);
	} catch (error) {
		console.error(error);

		return new RedirectCommand(
			router.createUrlTree([APP_PATHS.offline], { queryParams: { to: state.url } }),
			{ skipLocationChange: true },
		);
	}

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
