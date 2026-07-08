import type { TravelComissions } from "@/interfaces/travelComissions.interface";
import { handleDate } from "@/lib/handleDate";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useNavigate } from "react-router";

interface CustomTableProps {
  data?: TravelComissions[];
}

const columnHelper = createColumnHelper<TravelComissions>();

const columns = [
  columnHelper.accessor("viatico_id", {
    cell: (info) => info.getValue(),
    header: () => <span>Viatico</span>,
    footer: (info) => info.column.id,
  }),
  columnHelper.accessor((row) => row.instalacion_nombre, {
    id: "instalacion",
    cell: (info) => info.getValue(),
    header: () => <span>Apellidos</span>,
    footer: (info) => info.column.id,
  }),
  columnHelper.accessor("colaborador_nombre", {
    header: () => <span>Responsable</span>,
    footer: (info) => info.column.id,
  }),
  columnHelper.accessor("fecha_comision", {
    cell: (info) => handleDate(info.getValue()),
    header: () => <span>Fecha comision</span>,
    footer: (info) => info.column.id,
  }),
  columnHelper.accessor("actividades", {
    cell: (info) => {
      const total_actividades = info.getValue().length;
      const actividades_finalizadas = info.getValue().filter(a=>a.estado==="finalizada").length

      const porcentaje_avance = Math.round((actividades_finalizadas / total_actividades)*100);
      return `${porcentaje_avance}%`

    },
    header: () => <span>Actividades</span>,
    footer: (info) => info.column.id,
  }),
];


export const TravelComissionsTable = ({ data = [] }: CustomTableProps) => {
  const navigate = useNavigate();

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="overflow-scroll rounded-md border border-gray-200">
      <table className="w-full border-separate border-spacing-0">
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => (
                <th
                  key={header.id}
                  className="bg-slate-500 text-white p-4 text-left"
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
              className="hover:bg-slate-200 cursor-pointer"
              onClick={() =>
                navigate(`/home/viaticos/informe/${row.original.id}`)
              }
            >
              {row.getVisibleCells().map((cell) => (
                <td
                  key={cell.id}
                  className="p-4 border-b border-gray-200"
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
  );
};
