import { useState } from "react";
import { ChevronDown, ChevronRight, Layers3 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { AreaTreeNode } from "@/features/facilityAreas/helpers";

interface AreaTreeProps {
  nodes: AreaTreeNode[];
  selectedId: string | null;
  autoExpand?: boolean;
  onSelect: (areaId: string) => void;
}

const TreeNode = ({
  node,
  depth,
  expandedIds,
  selectedId,
  autoExpand,
  onToggle,
  onSelect,
}: {
  node: AreaTreeNode;
  depth: number;
  expandedIds: Set<string>;
  selectedId: string | null;
  autoExpand: boolean;
  onToggle: (areaId: string) => void;
  onSelect: (areaId: string) => void;
}) => {
  const expanded = autoExpand || expandedIds.has(node.id);
  const selected = selectedId === node.id;

  return (
    <div>
      <div
        className={cn(
          "flex items-center gap-1 rounded-md border border-transparent pr-2 transition-colors",
          selected ? "border-primary/30 bg-primary/10" : "hover:bg-muted/60",
        )}
        style={{ paddingLeft: `${depth * 16 + 4}px` }}
      >
        <button
          type="button"
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
          aria-label={expanded ? `Contraer ${node.nombre}` : `Expandir ${node.nombre}`}
          disabled={node.hijos.length === 0}
          onClick={() => onToggle(node.id)}
        >
          {node.hijos.length === 0 ? (
            <span className="size-1.5 rounded-full bg-border" />
          ) : expanded ? (
            <ChevronDown className="size-4" />
          ) : (
            <ChevronRight className="size-4" />
          )}
        </button>
        <button
          type="button"
          className="min-w-0 flex-1 py-2 text-left"
          onClick={() => onSelect(node.id)}
        >
          <span className="flex items-center gap-2">
            <Layers3 className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate text-sm font-medium">{node.nombre}</span>
            {!node.es_activo && <Badge variant="outline" className="shrink-0">Inactiva</Badge>}
          </span>
          <span className="mt-0.5 block truncate pl-6 text-xs text-muted-foreground">
            {node.tipo_area} · {node.deportes.length} deporte(s) · {node.hijos.length} subárea(s)
          </span>
        </button>
      </div>

      {expanded && node.hijos.length > 0 && (
        <div className="mt-0.5 space-y-0.5">
          {node.hijos.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              expandedIds={expandedIds}
              selectedId={selectedId}
              autoExpand={autoExpand}
              onToggle={onToggle}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const AreaTree = ({ nodes, selectedId, autoExpand = false, onSelect }: AreaTreeProps) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggle = (areaId: string) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(areaId)) next.delete(areaId);
      else next.add(areaId);
      return next;
    });
  };

  if (nodes.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        No hay áreas para los filtros seleccionados.
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      {nodes.map((node) => (
        <TreeNode
          key={node.id}
          node={node}
          depth={0}
          expandedIds={expandedIds}
          selectedId={selectedId}
          autoExpand={autoExpand}
          onToggle={toggle}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
};
