import {
  useState,
  type ComponentProps,
  type KeyboardEvent,
} from "react";
import { Plus, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeWhitespace } from "@/helpers/normalizeWhitespace";

type NativeInputProps = Pick<
  ComponentProps<"input">,
  "id" | "name" | "aria-describedby" | "aria-invalid"
>;

interface TagInputProps extends NativeInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  maxTags?: number;
  maxLength?: number;
}

export const TagInput = ({
  value,
  onChange,
  disabled,
  placeholder = "Escriba una etiqueta y presione Enter",
  maxTags,
  maxLength = 40,
  ...inputProps
}: TagInputProps) => {
  const [draft, setDraft] = useState("");
  const limitReached = maxTags !== undefined && value.length >= maxTags;
  const inputDisabled = disabled || limitReached;

  const addTag = () => {
    if (limitReached) return;

    const trimmed = normalizeWhitespace(draft);
    if (!trimmed) return;

    const exists = value.some(
      (tag) =>
        normalizeWhitespace(tag).toLocaleLowerCase("es") ===
        trimmed.toLocaleLowerCase("es"),
    );

    if (!exists) onChange([...value, trimmed]);
    setDraft("");
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter" && event.key !== ",") return;
    event.preventDefault();
    addTag();
  };

  const removeTag = (tag: string) => {
    onChange(value.filter((item) => item !== tag));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {value.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin etiquetas.</p>
        ) : (
          value.map((tag) => (
            <Badge key={tag} variant="secondary" className="gap-1">
              {tag}
              <button
                type="button"
                className="rounded-full p-0.5 transition-colors hover:bg-black/10 disabled:pointer-events-none disabled:opacity-50"
                aria-label={`Quitar etiqueta ${tag}`}
                disabled={disabled}
                onClick={() => removeTag(tag)}
              >
                <X className="size-3" />
              </button>
            </Badge>
          ))
        )}
      </div>

      <div className="flex gap-2">
        <Input
          {...inputProps}
          value={draft}
          disabled={inputDisabled}
          placeholder={
            limitReached
              ? "Se alcanzó el máximo de etiquetas"
              : placeholder
          }
          maxLength={maxLength}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Agregar etiqueta"
          disabled={inputDisabled || !draft.trim()}
          onClick={addTag}
        >
          <Plus className="size-4" />
        </Button>
      </div>

      {maxTags !== undefined && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {value.length} de {maxTags} etiquetas
        </p>
      )}
    </div>
  );
};
