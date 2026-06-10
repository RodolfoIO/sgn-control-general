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
    header: () => <div className="w-[120px]">Ticket</div>,
    cell: (info) => {
      const ticket = info.getValue();
      const ticketId = ticket.replace(/^0+/, "");

      return (
        <a
          href={`https://app.cdag.org.gt:21888/seguimientosgn/scp/tickets.php?id=${ticketId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 font-medium truncate block"
        >
          {ticket}
        </a>
      );
    },
  }),

  columnHelper.accessor("asunto", {
    header: () => <div className="w-75">Asunto</div>,
    cell: (info) => (
      <div className="truncate" title={info.getValue()}>
        {info.getValue()}
      </div>
    ),
  }),

  columnHelper.accessor("organizacion", {
    header: () => <div className="w-62.5">Instalación Deportiva</div>,
    cell: (info) => (
      <div className="truncate" title={info.getValue()}>
        {info.getValue()}
      </div>
    ),
  }),

  columnHelper.accessor("fechaCreacion", {
    header: () => <div className="w-40">Fecha de creación</div>,
    cell: (info) => (
      <div>
        {new Date(info.getValue()).toLocaleDateString("es-GT")}
      </div>
    ),
  }),

  columnHelper.accessor("diasHabiles", {
    header: () => <div className="w-30 text-center">Días abierto</div>,
    cell: (info) => (
      <div className="text-center">{info.getValue()}</div>
    ),
  }),
];

export const AgentTable = ({ agente, tickets }: AgentTableProps) => {
  console.log({agente},{tickets})
  const table = useReactTable({
    data: tickets,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="my-8">
      <h2 className="text-lg font-semibold mb-3">{agente}</h2>

      <div className="overflow-x-auto rounded-md border">
        <table className="min-w-full table-fixed text-sm">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => (
                  <th
                    key={header.id}
                    className="bg-slate-600 text-white p-2 text-left"
                  >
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
              <tr
                key={row.id}
                className="hover:bg-slate-100 transition-colors"
              >
                {row.getVisibleCells().map((cell) => (
                  <td
                    key={cell.id}
                    className="p-2 border-b align-top"
                  >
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