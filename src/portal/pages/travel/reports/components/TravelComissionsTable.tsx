import type { TravelInform } from "@/interfaces/travels/travelInforms.interface";
import { handleDate, toInputDate } from "@/lib/handleDate";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useNavigate } from "react-router";

interface CustomTableProps {
  data?: TravelInform[];
}

const columnHelper = createColumnHelper<TravelInform>();

const progressColor = (percentage: number) => {
  if (percentage <= 25) {
    return {
      bar: "bg-red-400",
      text: "text-red-600",
    };
  }

  if (percentage <= 50) {
    return {
      bar: "bg-orange-400",
      text: "text-orange-600",
    };
  }

  if (percentage < 95) {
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
  columnHelper.accessor("fecha_elaboracion", {
    cell: (info) => handleDate(toInputDate(info.getValue())),
    header: () => <span>Fecha elaboracion</span>,
    footer: (info) => info.column.id,
  }),
  columnHelper.accessor("destino", {
    cell: (info) => {
      const destinos = info.getValue();

      if (!destinos?.length) {
        return "Sin destino";
      }

      return destinos.join(" - ");
    },
    header: () => <span>Destino</span>,
  }),
  columnHelper.accessor("fecha_inicio", {
    cell: (info) => handleDate(info.getValue()),
    header: () => <span>Fecha inicio</span>,
    footer: (info) => info.column.id,
  }),
  columnHelper.accessor("fecha_fin", {
    cell: (info) => handleDate(info.getValue()),
    header: () => <span>Fecha fin</span>,
    footer: (info) => info.column.id,
  }),
  columnHelper.accessor("porcentaje_avance", {
    cell: (info) => {
      const porcentaje_avance = info.getValue() ?? 0;
      const porcentaje = Math.round(porcentaje_avance * 100);
      const color = progressColor(porcentaje);
      
      return (
        <div className="flex flex-col-reverse w-full items-center gap-2">
          <div className="w-full bg-gray-100 rounded-full h-2.5">
            <div
              className={`h-2.5 rounded-full ${color.bar}`}
              style={{ width: `${porcentaje}%` }}
            ></div>
          </div>
          <span
            className={`min-w-12 text-center text-sm font-semibold ${color.text}`}
          >
            {porcentaje}%
          </span>
        </div>
      );
    },
    header: () => <span>Avance</span>,
  }),
];

export const TravelComissionsTable = ({ data = [] }: CustomTableProps) => {
  const navigate = useNavigate();

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  if (data.length === 0) return <p>No hay informes de visita.</p>;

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
                navigate(`/home/visitas/informe/${row.original.id}`)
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
