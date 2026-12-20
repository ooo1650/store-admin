import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Eye, EyeOff, Footprints, MailCheck } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { ApiError, DEMO, post } from "../api/client";
import type { Me } from "../api/types";
import { Button, TextInput } from "../components/ui";
import { useAuth } from "../lib/auth";

function AuthShell({ children }: { children: ReactNode }) {
  const [imgOk, setImgOk] = useState(true);
  return (
    <div className="auth">
      <section className="auth-hero" aria-hidden>
        {imgOk ? (
          <img src="/login-hero.webp" alt="" onError={() => setImgOk(false)} />
        ) : (
          <Footprints className="auth-hero-fallback" />
        )}
        <div className="auth-hero-copy">
          <p className="auth-hero-title ps-display">
            Premium
            <br />
            Shoe
          </p>
          <p className="auth-hero-tag">Every pair counted. Every sale clear.</p>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-form-wrap">{children}</div>
      </section>
    </div>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  error,
  autoComplete,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  autoComplete: string;
  autoFocus?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="password-field">
      <TextInput
        label={label}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        required
      />
      <button
        type="button"
        className="reveal"
        onClick={() => setShow(!show)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

export function LoginPage() {
  const { me, loading } = useAuth();
  const qc = useQueryClient();
  const nav = useNavigate();
  const loc = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!loading && me) return <Navigate to={(loc.state as { from?: string })?.from ?? "/"} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const user = await post<Me>("/auth/login/", { username: username.trim(), password });
      qc.setQueryData(["me"], user);
      nav((loc.state as { from?: string })?.from ?? "/", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.status === 429
            ? "Too many attempts. Wait a few minutes and try again."
            : err.message
          : "Sign-in failed.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h1 className="ps-display auth-title">Sign in</h1>
      <p className="muted">Welcome back. Use the account your shop owner gave you.</p>
      {DEMO && (
        <p className="form-alert form-alert--ok" role="note">
          Demo Studio: sign in with username <b>demo</b> and password <b>demo</b>.
        </p>
      )}
      <form onSubmit={submit} className="auth-form" noValidate>
        {error && (
          <div className="form-alert" role="alert">
            {error}
          </div>
        )}
        <TextInput
          label="Username or email"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          autoFocus
          required
        />
        <PasswordInput label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
        <div className="auth-row">
          <Link to="/forgot-password" className="link">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" variant="accent" loading={busy} disabled={!username || !password} className="w-full">
          Sign in
        </Button>
      </form>
      <p className="muted small auth-note">No public sign-up. The owner adds staff accounts in Settings → Team.</p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await post("/auth/password-reset/", { email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't send the email.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthShell>
      <Link to="/login" className="link back-link">
        <ArrowLeft size={16} aria-hidden /> Back to sign in
      </Link>
      <h1 className="ps-display auth-title">Forgot password</h1>
      {sent ? (
        <div className="auth-sent" role="status">
          <MailCheck size={28} aria-hidden />
          <p>
            <b>Check your inbox.</b> If {email} belongs to an account, a reset link is on its way. It works for 3 days.
          </p>
          <p className="muted small">No email? Ask the shop owner to reset your password in Settings → Team.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="auth-form" noValidate>
          <p className="muted">Enter the email on your account and we'll send a link to set a new password.</p>
          <TextInput
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error}
            autoComplete="email"
            autoFocus
            required
          />
          <Button type="submit" variant="accent" loading={busy} className="w-full">
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { uid = "", token = "" } = useParams();
  const nav = useNavigate();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return setErrors({ password: "Use at least 8 characters." });
    if (pw !== pw2) return setErrors({ password2: "Passwords don't match." });
    setBusy(true);
    setErrors({});
    try {
      await post("/auth/password-reset/confirm/", { uid, token, password: pw });
      nav("/login", { replace: true, state: { reset: true } });
    } catch (err) {
      setErrors(err instanceof ApiError ? { ...err.fields, form: err.message } : { form: "Reset failed." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthShell>
      <h1 className="ps-display auth-title">New password</h1>
      <form onSubmit={submit} className="auth-form" noValidate>
        {errors.form && !errors.password && (
          <div className="form-alert" role="alert">
            {errors.form}
          </div>
        )}
        <PasswordInput
          label="New password"
          value={pw}
          onChange={setPw}
          error={errors.password}
          autoComplete="new-password"
          autoFocus
        />
        <PasswordInput
          label="Repeat new password"
          value={pw2}
          onChange={setPw2}
          error={errors.password2}
          autoComplete="new-password"
        />
        <Button type="submit" variant="accent" loading={busy} className="w-full">
          Set password
        </Button>
      </form>
    </AuthShell>
  );
}
