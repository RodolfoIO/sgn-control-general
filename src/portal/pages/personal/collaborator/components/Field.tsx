interface Props {
  label: string;
  value: string | React.ReactNode;
  capitalize?: boolean;
}

export default function Field({
  label,
  value,
  capitalize = false,
}: Props) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </span>

      <span
        className={`text-sm text-foreground ${
          capitalize ? "capitalize" : ""
        }`}
      >
        {value || "—"}
      </span>
    </div>
  );
}