import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslateDirective } from '@wawjs/ngx-translate';
import { APP_PATHS } from '../../../feature/auth/auth.guard';
import { StateMessageComponent } from '../../../ui/state-message/state-message.component';

/** Shown by `authGuard` when the account could not be loaded; retries the page the user wanted. */
@Component({
	imports: [StateMessageComponent, TranslateDirective],
	template: `
		<app-state-message
			tone="error"
			icon="cloud_off"
			title="Не вдалося завантажити ваші дані"
			text="Перевірте з’єднання з інтернетом і спробуйте ще раз."
		>
			<button
				class="btn btn-primary"
				type="button"
				[disabled]="retrying()"
				[attr.aria-busy]="retrying()"
				(click)="retry()"
				translate
			>
				Спробувати ще раз
			</button>
		</app-state-message>
	`,
})
export class OfflineComponent {
	private readonly _router = inject(Router);
	private readonly _route = inject(ActivatedRoute);

	protected readonly retrying = signal(false);

	constructor() {
		const onOnline = () => void this.retry();

		window.addEventListener('online', onOnline);
		inject(DestroyRef).onDestroy(() => window.removeEventListener('online', onOnline));
	}

	/** Still offline: the guard sends the navigation back here and the button is enabled again. */
	protected async retry() {
		if (this.retrying()) {
			return;
		}

		this.retrying.set(true);

		try {
			await this._router.navigateByUrl(
				// read now: this page stays open when another page fails to load
				this._route.snapshot.queryParamMap.get('to') ?? APP_PATHS.home,
			);
		} finally {
			this.retrying.set(false);
		}
	}
}
