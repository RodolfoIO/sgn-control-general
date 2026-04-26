// components/AgentTable.tsx

import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";

export interface TicketTabla {
  id: string;
  asunto: string;
  fechaCreacion: Date;
  diasHabiles: number;
  organizacion: string;
}

interface AgentTableProps {
  agente: string;
  tickets: TicketTabla[];
}

const columnHelper = createColumnHelper<TicketTabla>();

const columns = [
  columnHelper.accessor("id", {
    header: "Ticket",
    cell: (info) => {
      const ticket = info.getValue();
      const ticketId = ticket.replace(/^0+/, "");

      return (
        <a
          href={`https://app.cdag.org.gt:21888/seguimientosgn/scp/tickets.php?id=${ticketId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 font-medium"
        >
          {ticket}
        </a>
      );
    },
  }),

  columnHelper.accessor("asunto", {
    header: "Asunto",
  }),

  columnHelper.accessor("organizacion", {
    header: "Organización",
  }),

  columnHelper.accessor("fechaCreacion", {
    header: "Fecha",
    cell: (info) =>
      new Date(info.getValue()).toLocaleDateString("es-GT"),
  }),

  columnHelper.accessor("diasHabiles", {
    header: "Días abiertos",
  }),
];

export const AgentTable = ({ agente, tickets }: AgentTableProps) => {
  const table = useReactTable({
    data: tickets,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="my-10">
      <h2 className="text-xl font-bold mb-3">{agente}</h2>

      <div className="overflow-x-auto rounded-md border">
        <table className="min-w-full">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th key={header.id} className="bg-slate-500 text-white p-3">
                    {flexRender(
                      header.column.columnDef.header,
                      header.getContext()
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>

          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-100">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="p-3 border-b">
                    {flexRender(
                      cell.column.columnDef.cell,
                      cell.getContext()
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};