import { Routes } from '@angular/router';

/**
 * /theories and /theory/<slug>. Lazy, so the theory catalog stays out of the main bundle. Shown in
 * the app layout for everyone (app-area.routes.ts) and prerendered on the website.
 */
export const THEORY_PAGES: Routes = [
	{
		path: 'theories',
		loadChildren: () => import('./theory.routes').then((m) => m.THEORIES_ROUTES),
	},
	{
		path: 'theory',
		loadChildren: () => import('./theory.routes').then((m) => m.THEORY_ROUTES),
	},
];
