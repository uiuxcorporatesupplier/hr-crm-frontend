/** Firebase is used for sign-in only. All company data goes through the API (services/api.ts). */
import { getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, sendPasswordResetEmail, signInWithCustomToken, signInWithEmailAndPassword, signOut, updatePassword, type Auth } from 'firebase/auth';

let instance: Auth | undefined;

export function firebaseAuth(): Auth {
  if (instance) return instance;
  const app = getApps()[0] ?? initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
  });
  instance = getAuth(app);
  const emulator = process.env.NEXT_PUBLIC_AUTH_EMULATOR_URL;
  if (emulator) connectAuthEmulator(instance, emulator, { disableWarnings: true });
  return instance;
}

export async function login(identifier: string, password: string) {
  const value = identifier.trim();
  if (value.includes('@')) return signInWithEmailAndPassword(firebaseAuth(), value, password);
  const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
  let response: Response;
  try {
    response = await fetch(`${base}/auth/login-id`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: value, password }), cache: 'no-store' });
  } catch { throw Object.assign(new Error('Could not reach the sign-in service. Check your connection.'), { code: 'auth/network-request-failed' }); }
  const result = await response.json().catch(() => null) as { data?: { customToken?: string } } | null;
  if (!response.ok || !result?.data?.customToken) throw Object.assign(new Error('The login ID or password is incorrect.'), { code: 'auth/invalid-credential' });
  return signInWithCustomToken(firebaseAuth(), result.data.customToken);
}
export const logout = () => signOut(firebaseAuth());
export function changeCurrentPassword(password: string) {
  const user = firebaseAuth().currentUser;
  if (!user) return Promise.reject(Object.assign(new Error('Please sign in again.'), { code: 'auth/requires-recent-login' }));
  const email = user.email;
  if (!email) return Promise.reject(Object.assign(new Error('This account cannot sign in with email and password.'), { code: 'auth/invalid-credential' }));
  return updatePassword(user, password).then(() => signInWithEmailAndPassword(firebaseAuth(), email, password));
}
export const requestPasswordReset = (email: string) => sendPasswordResetEmail(firebaseAuth(), email.trim());

export function authMessage(error: unknown): string {
  switch ((error as { code?: string }).code) {
    case 'auth/invalid-credential': case 'auth/wrong-password': case 'auth/user-not-found': return 'The email address or password is incorrect.';
    case 'auth/invalid-email': return 'Enter a valid email address.';
    case 'auth/user-disabled': return 'Your account has been deactivated. Contact the company owner.';
    case 'auth/too-many-requests': return 'Too many attempts. Wait a few minutes or reset your password.';
    case 'auth/network-request-failed': return 'Could not reach the sign-in service. Check your connection.';
    default: return 'Sign-in failed. Please try again.';
  }
}
