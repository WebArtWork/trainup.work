import { inject, Service, signal } from '@angular/core';
import {
	collection,
	doc,
	Firestore,
	getDocsFromServer,
	limit,
	orderBy,
	query,
	serverTimestamp,
	Timestamp,
	where,
	writeBatch,
} from 'firebase/firestore';
import type { SessionFeedback } from '@trainup/planner';
import { EXERCISE_FLAG_SCHEMA_VERSION } from '../exercise-flag/exercise-flag.interface';
import { FirebaseService } from '../firebase/firebase.service';
import { isOfflineError } from '../firebase/firebase.util';
import {
	SESSION_NOTES_MAX_LENGTH,
	SESSION_SCHEMA_VERSION,
	sessionDuration,
	SessionExercise,
	sessionId,
	SessionPain,
	WorkoutSession,
} from './workout-session.interface';

export interface FinishedWorkout {
	planId: string;
	dayIndex: number;
	date: string;
	startedAt: Date;
	exercises: SessionExercise[];
	rpe: number | null;
	pain: SessionPain | null;
	notes: string;
}

/** What the adaptation rules need from a finished workout. */
export function toFeedback(session: WorkoutSession): SessionFeedback {
	const sets = session.exercises.flatMap((exercise) => exercise.sets);

	return {
		date: session.date,
		rpe: session.rpe ?? null,
		completionRate: sets.length ? sets.filter((set) => set.status === 'done').length / sets.length : 0,
		pain: !!session.pain,
	};
}

const HISTORY_LIMIT = 50;

/**
 * Finished workouts. Lists are read from the server: offline, `getDocs` answers with an empty cache
 * instead of failing. A list that was already loaded stays as it is while there is no connection.
 */
@Service()
export class WorkoutSessionService {
	private readonly _firebase = inject(FirebaseService);

	/** Completed sessions of the active plan, by plan day index. */
	readonly planSessions = signal<Map<number, WorkoutSession>>(new Map());
	readonly history = signal<WorkoutSession[]>([]);

	private _loadedPlanId: string | null = null;
	private _historyLoaded = false;

	async loadForPlan(planId: string): Promise<void> {
		const { db, uid } = this._context();
		const snapshot = await getDocsFromServer(
			query(collection(db, 'users', uid, 'sessions'), where('planId', '==', planId)),
		).catch((error: unknown) => _keepOffline(error, this._loadedPlanId === planId));

		if (!snapshot || !this._isCurrent(uid)) {
			return;
		}

		this._loadedPlanId = planId;
		this.planSessions.set(
			new Map(
				snapshot.docs.map((item) => {
					const session = item.data() as WorkoutSession;

					return [session.dayIndex, session] as const;
				}),
			),
		);
	}

	async loadHistory(): Promise<void> {
		const { db, uid } = this._context();
		const snapshot = await getDocsFromServer(
			query(
				collection(db, 'users', uid, 'sessions'),
				orderBy('completedAt', 'desc'),
				limit(HISTORY_LIMIT),
			),
		).catch((error: unknown) => _keepOffline(error, this._historyLoaded));

		if (!snapshot || !this._isCurrent(uid)) {
			return;
		}

		this._historyLoaded = true;
		this.history.set(snapshot.docs.map((item) => item.data() as WorkoutSession));
	}

	/** Every finished session dated on or after `date` (`YYYY-MM-DD`), for the dashboard totals. */
	async loadSince(date: string): Promise<WorkoutSession[]> {
		const { db, uid } = this._context();
		const snapshot = await getDocsFromServer(
			query(collection(db, 'users', uid, 'sessions'), where('date', '>=', date)),
		);

		return snapshot.docs.map((item) => item.data() as WorkoutSession);
	}

	async save(workout: FinishedWorkout): Promise<void> {
		const { db, uid } = this._context();
		const sets = workout.exercises.flatMap((exercise) => exercise.sets);
		const session: Omit<WorkoutSession, 'completedAt'> = {
			schemaVersion: SESSION_SCHEMA_VERSION,
			planId: workout.planId,
			dayIndex: workout.dayIndex,
			date: workout.date,
			status: sets.every((set) => set.status === 'done') ? 'completed' : 'partial',
			durationSeconds: sessionDuration(workout.startedAt),
			exercises: workout.exercises,
			rpe: workout.rpe,
			pain: workout.pain,
			notes: workout.notes.trim().slice(0, SESSION_NOTES_MAX_LENGTH),
			startedAt: Timestamp.fromDate(workout.startedAt),
		};
		const batch = writeBatch(db);

		batch.set(doc(db, 'users', uid, 'sessions', sessionId(workout.planId, workout.dayIndex)), {
			...session,
			completedAt: serverTimestamp(),
		});

		// Exercises that caused pain are paused in the same write (README §6.4).
		for (const exerciseId of workout.pain?.exerciseIds ?? []) {
			batch.set(doc(db, 'users', uid, 'exerciseFlags', exerciseId), {
				schemaVersion: EXERCISE_FLAG_SCHEMA_VERSION,
				exerciseId,
				reason: 'pain',
				areas: workout.pain!.areas,
				planId: workout.planId,
				sessionDate: workout.date,
				active: true,
				createdAt: serverTimestamp(),
				resolvedAt: null,
			});
		}

		await batch.commit();

		const saved = { ...session, completedAt: Timestamp.now() };

		this.planSessions.update((sessions) => new Map(sessions).set(workout.dayIndex, saved));
	}

	reset() {
		this._loadedPlanId = null;
		this._historyLoaded = false;
		this.planSessions.set(new Map());
		this.history.set([]);
	}

	/** An answer that arrives after sign-out must not fill the lists again. */
	private _isCurrent(uid: string): boolean {
		return this._firebase.auth?.currentUser?.uid === uid;
	}

	private _context(): { db: Firestore; uid: string } {
		const db = this._firebase.firestore;
		const uid = this._firebase.auth?.currentUser?.uid;

		if (!db || !uid) {
			throw new Error('No signed-in user.');
		}

		return { db, uid };
	}
}

/** No connection and the list is loaded already: `null` means keep it. Other failures go on. */
function _keepOffline(error: unknown, loaded: boolean): null {
	if (loaded && isOfflineError(error)) {
		return null;
	}

	throw error;
}
