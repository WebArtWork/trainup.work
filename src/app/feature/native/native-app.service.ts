import { inject, Service } from '@angular/core';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { siteLinkPath } from './site-link.util';

/** What only the Android and iOS apps need: opening shared website links and the Android back button. */
@Service()
export class NativeAppService {
	private readonly _router = inject(Router);

	/** Does nothing on the website and during prerender. */
	async initialize(): Promise<void> {
		if (!Capacitor.isNativePlatform()) {
			return;
		}

		const { App } = await import('@capacitor/app');

		await App.addListener('appUrlOpen', ({ url }) => this._open(url));

		// The link that started the app when it was closed.
		const launch = await App.getLaunchUrl();

		if (launch?.url) {
			this._open(launch.url);
		}

		if (Capacitor.getPlatform() === 'android') {
			// Without a listener the back button does nothing on the first screen.
			await App.addListener('backButton', ({ canGoBack }) => {
				if (canGoBack) {
					window.history.back();
				} else {
					void App.minimizeApp();
				}
			});
		}
	}

	private _open(url: string): void {
		const path = siteLinkPath(url);

		// Google Sign-In also returns to the app through a URL; only website links are pages.
		if (path) {
			void this._router.navigateByUrl(path);
		}
	}
}
