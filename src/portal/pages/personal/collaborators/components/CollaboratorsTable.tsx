import type { Collaborator } from "@/interfaces/personal/collaborator.interface";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useNavigate } from "react-router";

interface CustomTableProps {
  data?: Collaborator[];
}

const columnHelper = createColumnHelper<Collaborator>();

const columns = [
  columnHelper.accessor("nombres", {
    cell: (info) => info.getValue(),
    header: () => <span>Nombres</span>,
    footer: (info) => info.column.id,
  }),
  columnHelper.accessor((row) => row.apellidos, {
    id: "apellidos",
    cell: (info) => info.getValue(),
    header: () => <span>Apellidos</span>,
    footer: (info) => info.column.id,
  }),
  columnHelper.accessor("puesto", {
    cell: (info) => info.getValue() ?? "Sin asignar",
    header: () => <span>Puesto</span>,
    footer: (info) => info.column.id,
  }),
  columnHelper.accessor("instalacion", {
    cell: (info) => info.getValue() ?? "Sin asignar",
    header: () => <span>Instalacion</span>,
    footer: (info) => info.column.id,
  }),
];


export const CollaboratorsTable = ({ data = [] }: CustomTableProps) => {
  const navigate = useNavigate();

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="border rounded border-gray-200">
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
                navigate(`/home/personal/colaborador/${row.original.id}`)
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
