import { computed, effect, inject, Service, signal } from '@angular/core';
import type { Exercise } from '@trainup/planner';
import { LanguageService } from '@wawjs/ngx-translate';
import { collection, getDocsFromServer } from 'firebase/firestore';
import { FirebaseService } from '../firebase/firebase.service';
import { injectLocale } from '../plan/locale';
import {
	ExerciseTranslation,
	loadBundledCatalog,
	loadExerciseTranslations,
} from './bundled-catalog';
import { EXERCISE_IMAGES } from './exercise-images';

/**
 * The exercise catalog: the bundled src/data catalog plus the user's own exercises.
 * `exercises` is shown in the active language; `source` keeps the catalog as written.
 */
@Service()
export class ExerciseCatalogService {
	private readonly _firebase = inject(FirebaseService);
	private readonly _language = inject(LanguageService).language;
	private readonly _locale = injectLocale();

	/** The catalog as written, Ukrainian text included. The planner reads this so plans do not depend on the language. */
	readonly source = signal<Exercise[]>([]);
	readonly loaded = signal(false);
	readonly error = signal(false);
	readonly exercises = computed(() => {
		const translations = this._translations();

		return this.source()
			.map((exercise) => ({ ...exercise, ...translations[exercise.id] }))
			.sort((a, b) => a.name.localeCompare(b.name, this._locale()));
	});
	readonly byId = computed(
		() => new Map(this.exercises().map((exercise) => [exercise.id, exercise] as const)),
	);

	private readonly _translations = signal<Record<string, ExerciseTranslation>>({});
	/** Whose own exercises are in `source`. */
	private _uid: string | null = null;
	private _loading: Promise<void> | null = null;

	constructor() {
		effect(() => {
			const language = this._language();

			void loadExerciseTranslations(language).then((translations) => {
				if (this._language() === language) {
					this._translations.set(translations);
				}
			});
		});
	}

	/**
	 * The user's own exercises (created through the AI assistant connection) share the catalog's
	 * shape and ids start with `custom-`; they are only ever read from the user's own documents.
	 */
	isCustom(id: string): boolean {
		return id.startsWith('custom-');
	}

	/** Reloads the catalog and the user's exercises, e.g. after the assistant changed them. */
	refresh(): Promise<void> {
		this._loading = null;

		return this.ensureLoaded();
	}

	ensureLoaded(): Promise<void> {
		const uid = this._firebase.auth?.currentUser?.uid ?? null;

		if (uid !== this._uid) {
			this.reset();
			this._uid = uid;
		}

		if (!this._loading) {
			const loading = this._load(uid).catch((error: unknown) => {
				if (this._loading === loading) {
					this._loading = null;
					this.error.set(true);
				}

				throw error;
			});

			this._loading = loading;
		}

		return this._loading;
	}

	/** Forgets the catalog together with the user's own exercises. */
	reset() {
		this._uid = null;
		this._loading = null;
		this.source.set([]);
		this.loaded.set(false);
		this.error.set(false);
	}

	private async _load(uid: string | null) {
		this.error.set(false);

		const [catalog, custom] = await Promise.all([
			loadBundledCatalog(),
			this._loadCustom(uid),
		]);

		// Another user's exercises must not get into the list.
		if (uid !== this._uid) {
			return;
		}

		const exercises = [...catalog, ...custom];

		this.source.set(
			exercises.map((exercise) => ({
				...exercise,
				imageUrl: exercise.imageUrl || EXERCISE_IMAGES[exercise.id] || null,
			})),
		);
		this.loaded.set(true);
	}

	/** A failure here must not hide the shared catalog: it logs and keeps the exercises loaded before. */
	private async _loadCustom(uid: string | null): Promise<Exercise[]> {
		const db = this._firebase.firestore;

		if (!db || !uid) {
			return [];
		}

		try {
			const snapshot = await getDocsFromServer(
				collection(db, 'users', uid, 'customExercises'),
			);

			return snapshot.docs.map((doc) => {
				const { createdAt: _createdAt, updatedAt: _updatedAt, custom: _custom, ...exercise } = doc.data();

				return exercise as Exercise;
			});
		} catch (error) {
			console.error(error);

			return this.source().filter((exercise) => this.isCustom(exercise.id));
		}
	}
}
