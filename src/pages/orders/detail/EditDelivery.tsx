import { type FormEvent, useState } from "react";
import { ApiError, patch } from "../../../api/client";
import type { OrderDetail } from "../../../api/types";
import { Button, errorText, Select, Sheet, TextInput } from "../../../components/ui";

export const PROVINCES = [
  ["koshi", "Koshi"],
  ["madhesh", "Madhesh"],
  ["bagmati", "Bagmati"],
  ["gandaki", "Gandaki"],
  ["lumbini", "Lumbini"],
  ["karnali", "Karnali"],
  ["sudurpashchim", "Sudurpashchim"],
];

export function EditDelivery({
  o,
  onClose,
  onSaved,
}: {
  o: OrderDetail;
  onClose: () => void;
  onSaved: (o: OrderDetail) => void;
}) {
  const [f, setF] = useState({
    full_name: o.full_name,
    alt_phone: o.alt_phone,
    email: o.email,
    province: o.province,
    district: o.district,
    city: o.city,
    ward: o.ward,
    street: o.street,
    delivery_note: o.delivery_note,
    zone: o.zone,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      onSaved(await patch<OrderDetail>(`/orders/${o.id}/`, f));
    } catch (err) {
      setErrors(err instanceof ApiError && err.status === 400 ? err.fields : { form: errorText(err) });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title="Delivery details"
      wide
      footer={
        <div className="form-actions">
          <span className="grow" />
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button form="edit-delivery" type="submit" variant="accent" loading={busy}>
            Save
          </Button>
        </div>
      }
    >
      <form id="edit-delivery" onSubmit={submit} className="form-grid" noValidate>
        <TextInput label="Full name" value={f.full_name} onChange={set("full_name")} error={errors.full_name} />
        <TextInput
          label="Alternate phone"
          inputMode="tel"
          value={f.alt_phone}
          onChange={set("alt_phone")}
          error={errors.alt_phone}
        />
        <TextInput label="Email" type="email" value={f.email} onChange={set("email")} error={errors.email} />
        <Select label="Province" value={f.province} onChange={set("province")}>
          {PROVINCES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <TextInput label="District" value={f.district} onChange={set("district")} error={errors.district} />
        <TextInput label="City / municipality" value={f.city} onChange={set("city")} error={errors.city} />
        <TextInput label="Ward / area" value={f.ward} onChange={set("ward")} />
        <TextInput label="Street / landmark" value={f.street} onChange={set("street")} error={errors.street} />
        <Select
          label="Delivery area"
          value={f.zone}
          onChange={set("zone")}
          hint="Changing it re-prices the delivery charge."
        >
          <option value="inside_valley">Inside Kathmandu Valley</option>
          <option value="outside_valley">Outside Valley</option>
        </Select>
        <TextInput label="Delivery note" value={f.delivery_note} onChange={set("delivery_note")} />
        {errors.form && (
          <div className="form-alert span-all" role="alert">
            {errors.form}
          </div>
        )}
      </form>
    </Sheet>
  );
}
