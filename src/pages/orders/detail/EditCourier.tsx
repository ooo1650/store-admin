import { type FormEvent, useState } from "react";
import { patch } from "../../../api/client";
import type { OrderDetail } from "../../../api/types";
import { Button, errorText, Sheet, TextInput } from "../../../components/ui";

/** Courier name + tracking number: editable from confirmation until delivery (the address is locked by then). */
export function EditCourier({
  o,
  onClose,
  onSaved,
}: {
  o: OrderDetail;
  onClose: () => void;
  onSaved: (o: OrderDetail) => void;
}) {
  const [courier, setCourier] = useState(o.courier_name);
  const [tracking, setTracking] = useState(o.tracking_number);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      onSaved(
        await patch<OrderDetail>(`/orders/${o.id}/`, {
          courier_name: courier.trim(),
          tracking_number: tracking.trim(),
        }),
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title="Courier"
      footer={
        <div className="form-actions">
          <span className="grow" />
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button form="edit-courier" type="submit" variant="accent" loading={busy}>
            Save
          </Button>
        </div>
      }
    >
      <form id="edit-courier" onSubmit={submit} className="stack" noValidate>
        <TextInput
          label="Courier"
          value={courier}
          onChange={(e) => setCourier(e.target.value)}
          placeholder="e.g. Pathao, Nepal Can Move, our rider"
          maxLength={60}
        />
        <TextInput
          label="Tracking number"
          value={tracking}
          onChange={(e) => setTracking(e.target.value)}
          maxLength={60}
          hint="The customer sees both on their order page."
          error={error}
        />
      </form>
    </Sheet>
  );
}
