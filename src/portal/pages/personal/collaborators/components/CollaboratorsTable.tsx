import type { Collaborator } from "@/interfaces/collaborator.interface";
import {
    createColumnHelper,
    flexRender,
    getCoreRowModel,
    useReactTable,
  } from "@tanstack/react-table";
import { Link } from "react-router";
  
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
      id: "direccion",
      cell: (info) => info.getValue(),
      header: () => <span>Apellidos</span>,
      footer: (info) => info.column.id,
    }),
    columnHelper.accessor("puesto", {
      header: () => <span>Puesto</span>,
      footer: (info) => info.column.id,
    }),
    columnHelper.accessor("instalacion", {
      header: () => <span>Instalacion</span>,
      footer: (info) => info.column.id,
    }),
  ];
  
  export const CollaboratorsTable = ({data=[]}:CustomTableProps) => {
    const table = useReactTable({
      data,
      columns,
      getCoreRowModel: getCoreRowModel(),
    });
    return (
      <div>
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
                <tr key={row.id} className="hover:bg-slate-200 cursor-pointer">
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className="p-4 border-b border-gray-200"
                    >
                      <Link
                        to={`/home/personal/colaborador/${row.original.id}`}
                        className="block w-full h-full"
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </Link>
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
  