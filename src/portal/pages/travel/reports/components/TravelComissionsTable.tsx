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

const progressColor = (porcentaje_avance: number) => {
  if (porcentaje_avance <= 25) {
    return {
      bar: "bg-red-400",
      text: "text-red-600",
    };
  }

  if (porcentaje_avance <= 50) {
    return {
      bar: "bg-orange-400",
      text: "text-orange-600",
    };
  }

  if (porcentaje_avance < 95) {
    return {
      bar: "bg-yellow-300",
      text: "text-yellow-600",
    };
  }

  return {
    bar: "bg-green-400",
    text: "text-green-600",
  };
};

const columns = [
  columnHelper.accessor("viatico_id", {
    cell: (info) => info.getValue(),
    header: () => <span>Viatico</span>,
    footer: (info) => info.column.id,
  }),
  columnHelper.accessor((row) => row.instalacion_nombre, {
    id: "instalacion",
    cell: (info) => info.getValue(),
    header: () => <span>Instalacion</span>,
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
      const actividades_finalizadas = info
        .getValue()
        .filter((a) => a.estado === "finalizada").length;

      const porcentaje_avance = Math.round(
        (actividades_finalizadas / total_actividades) * 100,
      );
      return (
        <div className="flex w-full flex-row items-center gap-2">
          <div className="h-3 w-full overflow-hidden rounded-full bg-gray-200">
            <div
              className={`h-full rounded-full bg-linear-to-r transition-all duration-700 ease-in-out ${progressColor(porcentaje_avance).bar}`}
              style={{
                width: `${Math.min(100, Math.max(0, porcentaje_avance))}%`,
              }}
            />
          </div>

          <span
            className={`min-w-12 text-right text-sm font-semibold ${progressColor(porcentaje_avance).text}`}
          >
            {porcentaje_avance}%
          </span>
        </div>
      );
    },
    header: () => <span>Avance</span>,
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
    <div className="bg-white rounded-md border border-gray-200">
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
                    header.getContext(),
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
                <td key={cell.id} className="p-4 border-b border-gray-200">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
