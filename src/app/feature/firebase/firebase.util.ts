/** Firestore reports a read it could not send to the server (no connection) as `unavailable`. */
export function isOfflineError(error: unknown): boolean {
	return (error as { code?: unknown } | null)?.code === 'unavailable';
}
