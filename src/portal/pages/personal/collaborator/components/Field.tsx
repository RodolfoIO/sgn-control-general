interface Props {
    label: string;
    value: string | React.ReactNode;
  }
  
  export default function Field({ label, value }: Props) {
    return (
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</span>
        <span className="text-sm text-foreground">{value || '—'}</span>
      </div>
    );
  }
  