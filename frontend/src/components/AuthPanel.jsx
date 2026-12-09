import { useEffect, useState } from "react";
import { LogIn, LogOut, UserRound, X } from "lucide-react";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

export default function AuthPanel({ onSessionChange }) {
  const [session, setSession] = useState(null);
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return undefined;
    let mounted = true;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return;
      if (sessionError) setError(sessionError.message);
      setSession(data.session);
      onSessionChange?.(data.session);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      onSessionChange?.(nextSession);
      if (event === "PASSWORD_RECOVERY") {
        setMode("reset");
        setOpen(true);
        setMessage("Choose a new password for your StockLab account.");
      }
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [onSessionChange]);

  const submit = async event => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (authError) throw authError;
        setMessage(data.session
          ? "Account created. You are signed in."
          : "Account created. Check your email to verify your address before signing in.");
        if (!data.session) setMode("signin");
      } else if (mode === "reset") {
        const { error: authError } = await supabase.auth.updateUser({ password });
        if (authError) throw authError;
        setMessage("Your password has been updated.");
        setMode("signin");
        setOpen(false);
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
        setMessage("Signed in successfully.");
        setOpen(false);
      }
    } catch (authError) {
      setError(authError.message || "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    if (!supabase || !email.trim()) {
      setError("Enter your email address first.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin,
      });
      if (authError) throw authError;
      setMessage("If an account exists for this address, a password reset email has been sent.");
    } catch (authError) {
      setError(authError.message || "Unable to request a password reset.");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    if (!supabase) return;
    setBusy(true);
    setError("");
    try {
      const { error: authError } = await supabase.auth.signOut();
      if (authError) throw authError;
      setMessage("Signed out.");
    } catch (authError) {
      setError(authError.message || "Unable to sign out.");
    } finally {
      setBusy(false);
    }
  };

  if (!isSupabaseConfigured) {
    return <span className="auth-config-note" title="Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to enable authentication">Auth setup pending</span>;
  }

  return (
    <div className="auth-area">
      {session ? (
        <div className="auth-signed-in">
          <span className="auth-user"><UserRound size={15} /> {session.user.email}</span>
          <button className="auth-button" onClick={signOut} disabled={busy}><LogOut size={15} /> Sign out</button>
        </div>
      ) : (
        <button className="auth-button" onClick={() => { setOpen(true); setError(""); setMessage(""); }}>
          <LogIn size={15} /> Sign in
        </button>
      )}
      {open && (!session || mode === "reset") && (
        <div className="auth-backdrop" role="presentation" onMouseDown={event => {
          if (event.target === event.currentTarget) setOpen(false);
        }}>
          <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button className="auth-close" aria-label="Close sign in" onClick={() => setOpen(false)}><X size={18}/></button>
            <div className="eyebrow">STOCKLAB ACCOUNT</div>
            <h2 id="auth-title">{mode === "signup" ? "Create your account" : mode === "reset" ? "Set a new password" : "Welcome back"}</h2>
            <p>{mode === "signup" ? "Create a private workspace for your watchlists and paper portfolios." : mode === "reset" ? "Use a strong password you have not used elsewhere." : "Sign in to access your personal StockLab workspace."}</p>
            <form onSubmit={submit} className="auth-form">
              {mode !== "reset" && <label>Email address<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>}
              {mode === "signup" && <label>Full name<input autoComplete="name" value={fullName} onChange={e => setFullName(e.target.value)} maxLength={100} required /></label>}
              <label> {mode === "reset" ? "New password" : "Password"}<input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={e => setPassword(e.target.value)} minLength={8} required /></label>
              <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "reset" ? "Update password" : "Sign in"}</button>
            </form>
            {mode === "signin" && <button className="auth-link" onClick={resetPassword} disabled={busy}>Forgot password?</button>}
            {mode !== "reset" && <button className="auth-link" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(""); setMessage(""); }}>
              {mode === "signup" ? "Already have an account? Sign in" : "New to StockLab? Create an account"}
            </button>}
            {message && <div className="auth-message" role="status">{message}</div>}
            {error && <div className="auth-error" role="alert">{error}</div>}
            <small className="auth-disclaimer">Your account is managed securely by Supabase Auth. Never share your password.</small>
          </section>
        </div>
      )}
      {message && !open && <span className="auth-toast" role="status">{message}</span>}
    </div>
  );
}
