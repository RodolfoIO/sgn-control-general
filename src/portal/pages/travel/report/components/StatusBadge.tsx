interface Props {
    status:
      | "pendiente"
      | "en curso"
      | "en ejecucion"
      | "finalizada"
      | "fuera de tiempo";
  }
  
  const colors = {
    pendiente: "#9CA3AF",
    "en curso": "#3B82F6",
    "en ejecucion": "#F59E0B",
    finalizada: "#22C55E",
    "fuera de tiempo": "#EF4444",
  };
  
  export default function StatusBadge({ status }: Props) {
    return (
      <span
        style={{
          background: colors[status],
          color: "white",
          padding: "4px 10px",
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 600,
        }}
      >
        {status}
      </span>
    );
  }