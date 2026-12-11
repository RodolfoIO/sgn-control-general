import {
  useId,
  type ComponentProps,
} from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

type FieldsetA11yProps = Pick<
  ComponentProps<"fieldset">,
  "id" | "aria-describedby" | "aria-invalid"
>;

interface RoleAreaChecklistProps extends FieldsetA11yProps {
  title: string;
  options: string[];
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
}

const slugify = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "opcion";

export const RoleAreaChecklist = ({
  title,
  options,
  value,
  onChange,
  disabled,
  id,
  "aria-describedby": describedBy,
  "aria-invalid": ariaInvalid,
}: RoleAreaChecklistProps) => {
  const groupId = useId();
  const descriptionId = useId();
  const selected = new Set(value);
  const allOptions = Array.from(new Set([...options, ...value]));
  const a11yDescribedBy =
    [describedBy, descriptionId].filter(Boolean).join(" ") || undefined;

  const toggle = (option: string) => {
    if (selected.has(option)) {
      onChange(value.filter((item) => item !== option));
      return;
    }

    onChange([...value, option]);
  };

  return (
    <fieldset
      id={id}
      aria-describedby={a11yDescribedBy}
      aria-invalid={ariaInvalid}
      className="space-y-3 rounded-lg border p-4"
    >
      <legend className="sr-only">{title}</legend>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold" aria-hidden="true">
            {title}
          </h3>
          <p id={descriptionId} className="mt-1 text-xs text-muted-foreground">
            Sin selección = todos. Marque las opciones que deben ver el enlace.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || allOptions.length === 0}
            onClick={() => onChange(allOptions)}
          >
            Seleccionar todos
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled || value.length === 0}
            onClick={() => onChange([])}
          >
            Limpiar
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        {value.length} de {allOptions.length} seleccionados
      </p>

      {allOptions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay opciones disponibles en el catálogo.
        </p>
      ) : (
        <div className="max-h-72 overflow-y-auto pr-1">
          <div className="grid gap-3 sm:grid-cols-2">
            {allOptions.map((option, index) => {
              const optionId = `${groupId}-${slugify(option)}-${index}`;
              const isStale = !options.includes(option);

              return (
                <div key={option} className="flex items-start gap-2">
                  <Checkbox
                    id={optionId}
                    checked={selected.has(option)}
                    disabled={disabled}
                    onCheckedChange={() => toggle(option)}
                  />
                  <div className="min-w-0">
                    <Label
                      htmlFor={optionId}
                      className="cursor-pointer break-words"
                    >
                      {option}
                    </Label>
                    {isStale && (
                      <Badge
                        variant="outline"
                        className="ml-2 border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                      >
                        No vigente
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </fieldset>
  );
};
