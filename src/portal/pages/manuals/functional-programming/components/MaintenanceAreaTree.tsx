import { ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  getAreaSelectionState,
  type EligibleAreaNode,
} from "@/features/functionalMaintenance/helpers";
import { cn } from "@/lib/utils";

interface MaintenanceAreaTreeProps {
  nodes: EligibleAreaNode[];
  selected: Set<string>;
  onToggle: (node: EligibleAreaNode, checked: boolean) => void;
  disabled?: boolean;
  depth?: number;
}

const AreaTreeNodeRow = ({
  node,
  selected,
  onToggle,
  disabled,
  depth,
}: {
  node: EligibleAreaNode;
  selected: Set<string>;
  onToggle: (node: EligibleAreaNode, checked: boolean) => void;
  disabled?: boolean;
  depth: number;
}) => {
  const state = getAreaSelectionState(node, selected);
  const hasSelectable = node.seleccionable || node.children.length > 0;

  return (
    <div className="space-y-1">
      <label
        className={cn(
          "flex cursor-pointer items-start gap-3 rounded-md border border-transparent px-2 py-2 transition-colors hover:bg-muted/60",
          !hasSelectable && "cursor-default opacity-80 hover:bg-transparent",
        )}
        style={{ marginLeft: depth * 16 }}
      >
        <Checkbox
          className="mt-0.5"
          checked={state === "checked" ? true : state === "indeterminate" ? "indeterminate" : false}
          disabled={disabled || !hasSelectable}
          onCheckedChange={(value) => onToggle(node, value === true)}
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-medium">{node.nombre}</span>
            <Badge variant="outline" className="text-[10px] font-normal">
              {node.tipo_area}
            </Badge>
            {node.seleccionable ? (
              <Badge variant="secondary" className="text-[10px] font-normal">
                {node.elementos_coincidentes} elemento
                {node.elementos_coincidentes === 1 ? "" : "s"} · {node.unidades_coincidentes}{" "}
                unidad{node.unidades_coincidentes === 1 ? "" : "es"}
              </Badge>
            ) : (
              <span className="text-xs text-muted-foreground">
                {node.total_elementos} elemento
                {node.total_elementos === 1 ? "" : "s"} en subáreas
              </span>
            )}
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground" title={node.ruta}>
            {node.ruta}
          </span>
        </span>
        {node.children.length > 0 && (
          <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
        )}
      </label>

      {node.children.map((child) => (
        <AreaTreeNodeRow
          key={child.id}
          node={child}
          selected={selected}
          onToggle={onToggle}
          disabled={disabled}
          depth={depth + 1}
        />
      ))}
    </div>
  );
};

export const MaintenanceAreaTree = ({
  nodes,
  selected,
  onToggle,
  disabled,
  depth = 0,
}: MaintenanceAreaTreeProps) => {
  if (nodes.length === 0) {
    return (
      <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
        No hay áreas con elementos del tipo asociado al trabajo seleccionado.
      </p>
    );
  }

  return (
    <div className="max-h-80 overflow-y-auto rounded-lg border p-2">
      {nodes.map((node) => (
        <AreaTreeNodeRow
          key={node.id}
          node={node}
          selected={selected}
          onToggle={onToggle}
          disabled={disabled}
          depth={depth}
        />
      ))}
    </div>
  );
};
