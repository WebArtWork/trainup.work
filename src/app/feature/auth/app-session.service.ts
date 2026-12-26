import { inject, Service } from '@angular/core';
import { Router } from '@angular/router';
import { AccountService } from '../account/account.service';
import { AiConnectionService } from '../ai-connection/ai-connection.service';
import { ExerciseCatalogService } from '../exercise/exercise-catalog.service';
import { ExerciseFlagService } from '../exercise-flag/exercise-flag.service';
import { NutritionService } from '../nutrition/nutrition.service';
import { PlanService } from '../plan/plan.service';
import { ReminderService } from '../reminder/reminder.service';
import { CartService } from '../store/cart.service';
import { WeightService } from '../weight/weight.service';
import { WorkoutSessionService } from '../workout-session/workout-session.service';
import { APP_PATHS } from './auth.guard';
import { AuthService } from './auth.service';
import { clearPersonalStorage } from './personal-storage.util';

/** Ends the signed-in session: signs out and drops every per-user cache and stored key. */
@Service()
export class AppSessionService {
	private readonly _authService = inject(AuthService);
	private readonly _accountService = inject(AccountService);
	private readonly _planService = inject(PlanService);
	private readonly _sessionService = inject(WorkoutSessionService);
	private readonly _flags = inject(ExerciseFlagService);
	private readonly _reminderService = inject(ReminderService);
	private readonly _catalog = inject(ExerciseCatalogService);
	private readonly _weights = inject(WeightService);
	private readonly _nutrition = inject(NutritionService);
	private readonly _aiConnection = inject(AiConnectionService);
	private readonly _cart = inject(CartService);
	private readonly _router = inject(Router);

	async signOut(): Promise<void> {
		await this._authService.signOut();
		await this.leave();
	}

	/** Clears caches and returns to sign-in; the Auth user is already signed out or deleted. */
	async leave(): Promise<void> {
		this._accountService.reset();
		this._planService.reset();
		this._sessionService.reset();
		this._flags.reset();
		this._reminderService.reset();
		this._catalog.reset();
		this._weights.reset();
		this._nutrition.reset();
		this._aiConnection.reset();
		this._cart.clear();
		clearPersonalStorage();
		await this._router.navigateByUrl(APP_PATHS.signIn);
	}
}
