import { useState, useRef, useEffect } from "react";
import { Pencil, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type Props = {
  value: string;
  onSave: (newValue: string) => Promise<void> | void;
  className?: string;
  inputClassName?: string;
  maxLength?: number;
};

export function InlineEdit({ value, onSave, className, inputClassName, maxLength = 60 }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      setDraft(value);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [editing, value]);

  const cancel = () => setEditing(false);

  const save = async () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      toast.error("Name cannot be empty");
      return;
    }
    if (trimmed === value) {
      setEditing(false);
      return;
    }
    if (trimmed.length > maxLength) {
      toast.error(`Maximum ${maxLength} characters`);
      return;
    }
    setSaving(true);
    try {
      await onSave(trimmed);
      setEditing(false);
    } catch (e) {
      toast.error("Could not save");
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <div className={"flex items-center gap-1 " + (className ?? "")}>
        <Input
          ref={inputRef}
          value={draft}
          maxLength={maxLength}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") cancel();
          }}
          className={"h-8 " + (inputClassName ?? "")}
          disabled={saving}
        />
        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={save} disabled={saving}>
          <Check className="h-4 w-4 text-success" />
        </Button>
        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={cancel} disabled={saving}>
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className={"group flex items-center gap-1 " + (className ?? "")}>
      <span className="truncate">{value}</span>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="opacity-0 group-hover:opacity-100 transition rounded p-1 hover:bg-muted"
        aria-label="Rename"
      >
        <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
      </button>
    </div>
  );
}
