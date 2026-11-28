import { useState, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface AreasTagInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
}

export const AreasTagInput = ({
  value,
  onChange,
  disabled,
}: AreasTagInputProps) => {
  const [draft, setDraft] = useState("");

  const addArea = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;

    const exists = value.some(
      (area) =>
        area.trim().toLocaleLowerCase("es") ===
        trimmed.toLocaleLowerCase("es"),
    );

    if (!exists) onChange([...value, trimmed]);
    setDraft("");
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter" && event.key !== ",") return;
    event.preventDefault();
    addArea();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {value.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sin áreas registradas.
          </p>
        ) : (
          value.map((area) => (
            <Badge key={area} variant="secondary" className="gap-1 py-1">
              {area}
              <button
                type="button"
                aria-label={`Quitar área ${area}`}
                className="rounded-full p-0.5 hover:bg-black/10 disabled:cursor-not-allowed"
                disabled={disabled}
                onClick={() => onChange(value.filter((item) => item !== area))}
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))
        )}
      </div>
      <div className="flex gap-2">
        <Input
          aria-label="Nueva área deportiva"
          disabled={disabled}
          maxLength={80}
          placeholder="Ej. Baloncesto, fútbol, atletismo"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <Button
          type="button"
          variant="outline"
          disabled={disabled || !draft.trim()}
          onClick={addArea}
        >
          <Plus className="size-4" />
          Agregar
        </Button>
      </div>
    </div>
  );
};
