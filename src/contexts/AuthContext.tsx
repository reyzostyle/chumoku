import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { arriving, storedUser, supabase } from '../lib/supabase';
import { forgetTables } from '../lib/kept';
import { User } from '@supabase/supabase-js';
import { rememberLastEmail } from '../lib/user';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Known from the first paint on: nobody waits for a spinner to see the page.
  // Only the way back from Google or an email has to wait for an answer.
  const [user, setUser] = useState<User | null>(storedUser);
  const [loading, setLoading] = useState(arriving);

  useEffect(() => {
    supabase.auth.getSession()
      // An error here is the network: whoever was signed in still is.
      .then(({ data: { session }, error }) => { rememberLastEmail(session?.user?.email); if (session || !error) setUser(session?.user ?? null); })
      .catch(() => {})
      .finally(() => setLoading(false));
    // If getSession() hangs (navigator.locks held by another tab), go on.
    const timeout = setTimeout(() => setLoading(false), 3000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
      if (event === 'SIGNED_OUT') forgetTables();
      // Every way in lands here - password, Google, a confirmation link - so
      // this is the one place that has to remember who it was. See lib/user.ts
      // for why it is an email and not a session.
      rememberLastEmail(session?.user?.email);
    });

    return () => { clearTimeout(timeout); subscription.unsubscribe(); };
  }, []);

  const signInWithEmail = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signUpWithEmail = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) throw error;
  };

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) throw error;
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AuthContext.Provider value={{ user, loading, signInWithEmail, signUpWithEmail, signInWithGoogle, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
