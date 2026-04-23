import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  linkWithPopup,
  linkWithCredential,
  EmailAuthProvider,
  signOut,
} from 'firebase/auth';
import { ref, get, set } from 'firebase/database';
import { auth, db } from '../firebase';

const AuthContext = createContext(null);
const googleProvider = new GoogleAuthProvider();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) {
        setUser(u);
        setLoading(false);
      } else {
        // Auto sign-in anonymously
        signInAnonymously(auth).catch(() => setLoading(false));
      }
    });
    return unsub;
  }, []);

  // Migrate data from old anonymous account to newly linked account
  const migrateData = useCallback(async (oldUid, newUid) => {
    if (oldUid === newUid) return;
    try {
      const oldRef = ref(db, `users/${oldUid}`);
      const snap = await get(oldRef);
      if (snap.exists()) {
        await set(ref(db, `users/${newUid}`), snap.val());
      }
    } catch (e) {
      console.warn('Migration failed:', e);
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const oldUid = user?.uid;
    try {
      if (user?.isAnonymous) {
        const result = await linkWithPopup(user, googleProvider);
        setUser(result.user);
        return result.user;
      }
      const result = await signInWithPopup(auth, googleProvider);
      if (oldUid) await migrateData(oldUid, result.user.uid);
      return result.user;
    } catch (e) {
      // If already linked, just sign in
      if (e.code === 'auth/credential-already-in-use' || e.code === 'auth/provider-already-linked') {
        const result = await signInWithPopup(auth, googleProvider);
        if (oldUid) await migrateData(oldUid, result.user.uid);
        return result.user;
      }
      throw e;
    }
  }, [user, migrateData]);

  const loginWithEmail = useCallback(async (email, password) => {
    const oldUid = user?.uid;
    try {
      if (user?.isAnonymous) {
        const cred = EmailAuthProvider.credential(email, password);
        const result = await linkWithCredential(user, cred);
        setUser(result.user);
        return result.user;
      }
      const result = await signInWithEmailAndPassword(auth, email, password);
      if (oldUid) await migrateData(oldUid, result.user.uid);
      return result.user;
    } catch (e) {
      if (e.code === 'auth/credential-already-in-use') {
        const result = await signInWithEmailAndPassword(auth, email, password);
        if (oldUid) await migrateData(oldUid, result.user.uid);
        return result.user;
      }
      throw e;
    }
  }, [user, migrateData]);

  const signupWithEmail = useCallback(async (email, password) => {
    const oldUid = user?.uid;
    try {
      if (user?.isAnonymous) {
        const cred = EmailAuthProvider.credential(email, password);
        const result = await linkWithCredential(user, cred);
        setUser(result.user);
        return result.user;
      }
      const result = await createUserWithEmailAndPassword(auth, email, password);
      if (oldUid) await migrateData(oldUid, result.user.uid);
      return result.user;
    } catch (e) {
      throw e;
    }
  }, [user, migrateData]);

  const logout = useCallback(async () => {
    await signOut(auth);
    // Will trigger onAuthStateChanged → anonymous sign-in
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, loginWithGoogle, loginWithEmail, signupWithEmail, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}
