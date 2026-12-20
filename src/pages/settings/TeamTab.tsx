import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { get, patch, post } from "../../api/client";
import type { User } from "../../api/types";
import {
  Button,
  Card,
  cx,
  Empty,
  ErrorState,
  errorText,
  Select,
  Sheet,
  Skeleton,
  TextInput,
  useToast,
} from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { ago } from "../../lib/format";

export function TeamTab() {
  const q = useQuery({ queryKey: ["users"], queryFn: () => get<User[]>("/users/") });
  const qc = useQueryClient();
  const toast = useToast();
  const { me } = useAuth();
  const [edit, setEdit] = useState<(Partial<User> & { password?: string }) | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    setBusy(true);
    try {
      const body = { ...edit };
      if (!body.password) delete body.password;
      if (edit.id) await patch(`/users/${edit.id}/`, body);
      else await post("/users/", body);
      qc.invalidateQueries({ queryKey: ["users"] });
      toast({
        text: edit.id ? "Account updated" : "Account created. Share the username and password in person.",
        tone: "ok",
      });
      setEdit(null);
    } catch (err) {
      setErrors({ ...((err as { fields?: Record<string, string> }).fields ?? {}), form: errorText(err) });
    } finally {
      setBusy(false);
    }
  };
  const toggleActive = async (u: User) => {
    try {
      await patch(`/users/${u.id}/`, { is_active: !u.is_active });
      qc.invalidateQueries({ queryKey: ["users"] });
    } catch (err) {
      toast({ text: errorText(err), tone: "error" });
    }
  };
  return (
    <Card
      title="Team"
      action={
        <Button
          size="sm"
          icon={<UserPlus size={16} aria-hidden />}
          onClick={() => {
            setErrors({});
            setEdit({ role: "staff", is_active: true });
          }}
        >
          Add staff
        </Button>
      }
    >
      {q.isPending ? (
        <Skeleton rows={2} height={56} />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => q.refetch()} />
      ) : q.data.length === 0 ? (
        <Empty title="No accounts" />
      ) : (
        <ul className="simple-list">
          {q.data.map((u) => (
            <li key={u.id} className={cx("simple-row", !u.is_active && "row-off")}>
              <span className="avatar" aria-hidden>
                {(u.full_name || u.username).slice(0, 1).toUpperCase()}
              </span>
              <span className="grow">
                <b>{u.full_name || u.username}</b> <span className="muted small">@{u.username}</span>
                <span className="block muted small">
                  {u.role === "owner" ? "Owner" : "Staff"}
                  {u.email && ` · ${u.email}`} · {u.last_login ? `last seen ${ago(u.last_login)}` : "never signed in"}
                </span>
              </span>
              {!u.is_active && <span className="ps-badge ps-badge--out">Deactivated</span>}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setErrors({});
                  setEdit(u);
                }}
              >
                Edit
              </Button>
              {u.id !== me?.id && (
                <Button size="sm" variant="ghost" onClick={() => toggleActive(u)}>
                  {u.is_active ? "Deactivate" : "Reactivate"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">
        Staff can record sales, receive and count stock, and manage articles. They never see cost prices or profit, and
        can't delete anything. Accounts are deactivated, never deleted, so history keeps their name.
      </p>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit account" : "New staff account"}>
        {edit && (
          <form onSubmit={save} className="stack-sm" noValidate>
            {errors.form && (
              <div className="form-alert" role="alert">
                {errors.form}
              </div>
            )}
            <TextInput
              label="Full name"
              value={edit.full_name ?? ""}
              onChange={(e) => setEdit({ ...edit, full_name: e.target.value })}
            />
            <TextInput
              label="Username"
              value={edit.username ?? ""}
              autoCapitalize="none"
              onChange={(e) => setEdit({ ...edit, username: e.target.value })}
              error={errors.username}
            />
            <TextInput
              label="Email"
              type="email"
              value={edit.email ?? ""}
              onChange={(e) => setEdit({ ...edit, email: e.target.value })}
              error={errors.email}
              hint="Needed for password reset emails."
            />
            <Select
              label="Role"
              value={edit.role}
              onChange={(e) => setEdit({ ...edit, role: e.target.value as User["role"] })}
              disabled={edit.id === me?.id}
            >
              <option value="staff">Staff</option>
              <option value="owner">Owner</option>
            </Select>
            <TextInput
              label={edit.id ? "New password (leave empty to keep)" : "Starting password"}
              type="text"
              value={edit.password ?? ""}
              autoComplete="new-password"
              onChange={(e) => setEdit({ ...edit, password: e.target.value })}
              error={errors.password}
              hint="At least 8 characters, not only numbers."
            />
            <Button type="submit" variant="accent" loading={busy}>
              {edit.id ? "Save" : "Create account"}
            </Button>
          </form>
        )}
      </Sheet>
    </Card>
  );
}
