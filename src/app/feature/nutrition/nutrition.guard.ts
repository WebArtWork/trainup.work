import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { NutritionService } from './nutrition.service';

/** Without a diet plan, the Nutrition tab opens the plan list so you can pick one first. */
export const dietPlanChosenGuard: CanActivateFn = async () => {
	const nutrition = inject(NutritionService);
	const router = inject(Router);

	try {
		await nutrition.ensureSettings();
	} catch (error) {
		// The page shows its own load error and retry.
		console.error(error);
		return true;
	}

	return nutrition.activePlanId() ? true : router.parseUrl('/nutrition/plans');
};
