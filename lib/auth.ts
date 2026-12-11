/** An explicit disabled seam, not an authentication implementation. */
export type AuthSession = { userId: string };
export interface AuthProvider { getSession(): Promise<AuthSession | null> }
export const unavailableAuth: AuthProvider = { async getSession() { return null; } };
