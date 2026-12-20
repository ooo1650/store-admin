import { type FormEvent, useEffect, useState } from "react";
import type { NextStep, OrderDetail } from "../../../api/types";
import { ShoeThumb } from "../../../components/shoe";
import { Button, Select, Sheet, TextInput } from "../../../components/ui";
import { rs } from "../../../lib/format";

export function StepSheet({
  step,
  order,
  busy,
  onClose,
  onRun,
}: {
  step: NextStep | null;
  order: OrderDetail;
  busy: boolean;
  onClose: () => void;
  onRun: (s: NextStep, extra: Record<string, unknown>) => Promise<boolean>;
}) {
  const [value, setValue] = useState("");
  const [tracking, setTracking] = useState("");
  const [returns, setReturns] = useState<Record<number, number>>({});
  const [error, setError] = useState("");
  useEffect(() => {
    setValue(step?.needs === "courier" ? order.courier_name : "");
    setTracking(step?.needs === "courier" ? order.tracking_number : "");
    setReturns({});
    setError("");
  }, [step]);
  if (!step) return null;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (step.needs === "reference" && value.trim().length < 3)
      return setError("Enter the transaction or reference number you checked.");
    if ((step.needs === "reason" || step.needs === "items") && !value.trim()) return setError("Give a reason.");
    if (step.needs === "items" && !Object.values(returns).some((n) => n > 0))
      return setError("Choose which pairs came back.");
    await onRun(
      step,
      step.needs === "reference"
        ? { reference: value.trim() }
        : step.needs === "courier"
          ? { courier: value.trim(), tracking: tracking.trim() }
          : step.needs === "items"
            ? { reason: value.trim(), returns }
            : { reason: value.trim() },
    );
  };
  const cancelReasons = [
    "Customer cancelled on the call",
    "Customer not reachable",
    "Fake order",
    "Out of stock",
    "Payment not received",
  ];
  return (
    <Sheet
      open
      onClose={onClose}
      title={step.label}
      footer={
        <div className="form-actions">
          <span className="grow" />
          <Button variant="ghost" onClick={onClose}>
            Back
          </Button>
          <Button form="step-form" type="submit" variant={step.danger ? "danger" : "accent"} loading={busy}>
            {step.label}
          </Button>
        </div>
      }
    >
      <form id="step-form" onSubmit={submit} className="stack" noValidate>
        {step.needs === "courier" && (
          <>
            <TextInput
              label="Courier (optional)"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="e.g. Pathao, Nepal Can Move, our rider"
              maxLength={60}
            />
            <TextInput
              label="Tracking number (optional)"
              value={tracking}
              onChange={(e) => setTracking(e.target.value)}
              maxLength={60}
              hint="The customer sees both on their order page."
            />
          </>
        )}
        {step.needs === "reference" && (
          <>
            <p>
              Check that <b>{rs(order.total_paisa)}</b> arrived in your {order.payment_method_label} account
              {order.proofs.length ? " and matches the screenshot" : ""}.
            </p>
            <TextInput
              label="Transaction / reference number"
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              error={error}
              autoComplete="off"
            />
          </>
        )}
        {step.needs === "reason" && (
          <>
            <p>
              {["confirmed", "packed"].includes(order.status)
                ? "The pairs go back on the shelf."
                : "The held pairs go back on sale."}{" "}
              The customer is not notified automatically.
            </p>
            <div className="chip-row">
              {cancelReasons.map((r) => (
                <button
                  key={r}
                  type="button"
                  className="ps-chip"
                  aria-pressed={value === r}
                  onClick={() => setValue(r)}
                >
                  {r}
                </button>
              ))}
            </div>
            <TextInput label="Reason" value={value} onChange={(e) => setValue(e.target.value)} error={error} />
          </>
        )}
        {step.needs === "items" && (
          <>
            <p>Returned pairs go back into stock.</p>
            <ul className="simple-list">
              {order.items.map((i) => {
                const left = i.qty - i.returned_qty;
                return (
                  <li key={i.id} className="simple-row">
                    <ShoeThumb image={i.image} alt={i.article_name} size="sm" />
                    <span className="grow">
                      <b>{i.article_name}</b>
                      <br />
                      <span className="muted small">
                        {i.colour_name} · {i.size_label}
                      </span>
                    </span>
                    <Select
                      label="Pairs back"
                      value={String(returns[i.id] ?? 0)}
                      disabled={left === 0}
                      onChange={(e) => setReturns({ ...returns, [i.id]: Number(e.target.value) })}
                    >
                      {Array.from({ length: left + 1 }, (_, n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </Select>
                  </li>
                );
              })}
            </ul>
            <TextInput
              label="Reason"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              error={error}
              placeholder="e.g. Too small"
            />
          </>
        )}
      </form>
    </Sheet>
  );
}
