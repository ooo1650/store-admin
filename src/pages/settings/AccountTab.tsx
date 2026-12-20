import { useState, type FormEvent } from "react";
import { post } from "../../api/client";
import { Button, Card, errorText, TextInput, Toggle, useToast } from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { useOrderSound } from "../../lib/orders";
import { getThemePref, setThemePref, type ThemePref } from "../../lib/theme";

export function AccountTab() {
  const [sound, setSound] = useOrderSound();
  const { me } = useAuth();
  const toast = useToast();
  const [theme, setTheme] = useState<ThemePref>(getThemePref());
  const [pw, setPw] = useState({ current_password: "", new_password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const change = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await post("/auth/change-password/", pw);
      setPw({ current_password: "", new_password: "" });
      setErrors({});
      toast({ text: "Password changed", tone: "ok" });
    } catch (err) {
      setErrors((err as { fields?: Record<string, string> }).fields ?? { form: errorText(err) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack">
      <Card title="You">
        <p>
          <b>{me?.full_name || me?.username}</b> · {me?.role === "owner" ? "Owner" : "Staff"}
        </p>
        <p className="muted small">
          @{me?.username}
          {me?.email && ` · ${me.email}`}
        </p>
      </Card>
      <Card title="Appearance">
        <div className="chip-row" role="radiogroup" aria-label="Theme">
          {(["light", "dark", "system"] as ThemePref[]).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={theme === t}
              className="ps-chip chip-lg"
              aria-pressed={theme === t}
              onClick={() => {
                setTheme(t);
                setThemePref(t);
              }}
            >
              {t === "system" ? "Match device" : t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <Toggle
          label="Sound for new orders"
          checked={sound}
          onChange={setSound}
          hint="A soft chime on this device when a website order arrives. The red badge shows either way."
        />
      </Card>
      <Card title="Change password">
        <form onSubmit={change} className="form-grid" noValidate>
          <TextInput
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={pw.current_password}
            onChange={(e) => setPw({ ...pw, current_password: e.target.value })}
            error={errors.current_password}
          />
          <TextInput
            label="New password"
            type="password"
            autoComplete="new-password"
            value={pw.new_password}
            onChange={(e) => setPw({ ...pw, new_password: e.target.value })}
            error={errors.new_password}
          />
          {errors.form && (
            <div className="form-alert span-all" role="alert">
              {errors.form}
            </div>
          )}
          <div className="form-actions span-all">
            <span className="grow" />
            <Button type="submit" loading={busy} disabled={!pw.current_password || !pw.new_password}>
              Change password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
