import { DOCUMENT } from '@angular/common';
import { inject, Service, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { companyProfile } from '../company/company.data';

const COPIED_MS = 2000;

/** Shares a public page by its website address, also from the apps (whose own address is local). */
@Service()
export class ShareService {
	private readonly _window = inject(DOCUMENT).defaultView;
	private _copiedTimer?: ReturnType<typeof setTimeout>;

	/** True for a moment after the link was copied, where there is no share sheet (most desktop browsers). */
	readonly copied = signal(false);

	/** Call straight from the click: browsers allow sharing and copying only during the tap itself. */
	async share(path: string, title: string): Promise<void> {
		const url = companyProfile.siteUrl + path;

		if (Capacitor.isNativePlatform()) {
			const { Share } = await import('@capacitor/share');

			// Closing the sheet rejects; that is a choice, not a failure.
			await Share.share({ title, url, dialogTitle: title }).catch(() => undefined);
			return;
		}

		const navigator = this._window?.navigator;

		if (navigator?.share) {
			try {
				await navigator.share({ title, url });
				return;
			} catch (error) {
				if ((error as { name?: string } | null)?.name === 'AbortError') {
					return;
				}
			}
		}

		await navigator?.clipboard?.writeText(url);
		this.copied.set(true);
		clearTimeout(this._copiedTimer);
		this._copiedTimer = setTimeout(() => this.copied.set(false), COPIED_MS);
	}
}
