import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";

export interface TicketAsignado {
  ticket_numero: string;
  descripcion: string;
  fecha_creacion: Date;
  dias_abiertos: number;
  instalacion_deportiva: string;
}

interface AgentTableProps {
  agente: string;
  tickets: TicketAsignado[];
}

const columnHelper = createColumnHelper<TicketAsignado>();

const columns = [
  columnHelper.accessor("ticket_numero", {
    header: () => <span>Ticket</span>,
    cell: (info) => {
      const ticket = info.getValue();
      const ticketId = ticket.replace(/^0+/, "");
  
      return (
        <a
          href={`https://app.cdag.org.gt:21888/seguimientosgn/scp/tickets.php?id=${ticketId}`}
          className="text-blue-600 font-medium"
          target="_blank"
          rel="noopener noreferrer"
        >
          {ticket}
        </a>
      );
    }
  }),

  columnHelper.accessor("descripcion", {
    header: () => <span>Descripción</span>,
    cell: (info) => info.getValue(),
  }),

  columnHelper.accessor("instalacion_deportiva", {
    header: () => <span>Instalación</span>,
    cell: (info) => info.getValue(),
  }),

  columnHelper.accessor("fecha_creacion", {
    header: () => <span>Fecha creación</span>,
    cell: (info) => new Date(info.getValue()).toLocaleDateString("es-GT"),
  }),

  columnHelper.accessor("dias_abiertos", {
    header: () => <span>Días abiertos</span>,
    cell: (info) => info.getValue(),
  }),
];

export const AgentTable = ({ agente, tickets }: AgentTableProps) => {
  const sortedTickets = [...tickets].sort(
    (a, b) =>
      new Date(a.fecha_creacion).getTime() -
      new Date(b.fecha_creacion).getTime(),
  );

  const table = useReactTable({
    data: sortedTickets,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="my-10">
      <h2 className="text-xl font-bold mb-3">{agente}</h2>

      <div className="overflow-x-auto rounded-md border border-gray-200 shadow-sm">
      <table className="border-separate border-spacing-0 min-w-225 w-full">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className="bg-slate-500 text-white p-3 text-left whitespace-nowrap"
                    style={{
                      width:
                        header.id === "ticket_numero"
                          ? "10%"
                          : (header.id === "descripcion"||header.id === "instalacion_deportiva")
                          ? "35%"
                          : "18%",
                    }}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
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
                  <td
                    key={cell.id}
                    className="p-3 border-b border-gray-200 whitespace-nowrap"
                    style={{
                      width:
                        cell.column.id === "ticket_numero"
                          ? "10%"
                          : ( cell.column.id === "descripcion"||cell.column.id === "instalacion_deportiva")
                          ? "35%"
                          : "18%",
                    }}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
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
