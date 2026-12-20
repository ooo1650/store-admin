import { type FormEvent, useState } from "react";
import { post } from "../../../api/client";
import { Button, Card, errorText, TextArea, useToast } from "../../../components/ui";

export function NotesCard({ orderId, count, onAdded }: { orderId: number; count: number; onAdded: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      await post(`/orders/${orderId}/notes/`, { text });
      setText("");
      onAdded();
      toast({ text: "Note added", tone: "ok" });
    } catch (err) {
      toast({ text: errorText(err), tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card
      title="Internal notes"
      action={<span className="muted small">{count ? `${count} in timeline` : "Only your team sees these"}</span>}
    >
      <form onSubmit={submit} className="stack-sm">
        <TextArea
          label="Add a note"
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. Asked to deliver after 5 pm"
        />
        <Button type="submit" size="sm" loading={busy} disabled={!text.trim()}>
          Add note
        </Button>
      </form>
    </Card>
  );
}
