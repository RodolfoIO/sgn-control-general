import { Skeleton } from "@/components/ui/skeleton";
import type { PersonalDirectoryEntry } from "@/interfaces/directory/personalDirectory.interface";

interface PersonalDirectoryTableProps {
  data: PersonalDirectoryEntry[];
}

const EMPTY_VALUE = "Sin información";

export const PersonalDirectoryTableSkeleton = () => (
  <div className="flex w-full flex-col gap-2" aria-label="Cargando directorio">
    {Array.from({ length: 8 }).map((_, index) => (
      <Skeleton key={index} className="h-14 w-full" />
    ))}
  </div>
);

export const PersonalDirectoryTable = ({
  data,
}: PersonalDirectoryTableProps) => {
  if (data.length === 0) {
    return (
      <div className="rounded-md border border-dashed p-10 text-center text-sm text-muted-foreground">
        No se encontraron colaboradores.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-md border border-gray-200">
      <table className="w-full min-w-225 table-fixed border-separate border-spacing-0">
        <colgroup>
          <col className="w-[22%]" />
          <col className="w-[21%]" />
          <col className="w-[21%]" />
          <col className="w-[14%]" />
          <col className="w-[22%]" />
        </colgroup>
        <thead>
          <tr>
            {[
              "Nombre",
              "Puesto",
              "Instalación",
              "Teléfono",
              "Correo",
            ].map((header) => (
              <th
                key={header}
                scope="col"
                className="whitespace-nowrap bg-slate-500 p-4 text-left font-medium text-white"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((collaborator) => (
            <tr key={collaborator.id} className="hover:bg-slate-50">
              <td className="wrap-break-word whitespace-normal border-b border-gray-200 p-4 font-medium">
                {collaborator.nombre || EMPTY_VALUE}
              </td>
              <td className="wrap-break-word whitespace-normal border-b border-gray-200 p-4">
                {collaborator.puesto ?? "Sin asignar"}
              </td>
              <td className="wrap-break-word whitespace-normal border-b border-gray-200 p-4">
                {collaborator.instalacion ?? "Sin asignar"}
              </td>
              <td className="wrap-break-word whitespace-normal border-b border-gray-200 p-4">
                {collaborator.telefono ? (
                  <div className="flex flex-col">
                    {collaborator.telefono
                      .split("/")
                      .filter(Boolean)
                      .map((phoneNumber, index) => (
                        <span key={`${collaborator.id}-${phoneNumber}-${index}`}>
                          {phoneNumber}
                        </span>
                      ))}
                  </div>
                ) : (
                  EMPTY_VALUE
                )}
              </td>
              <td className="wrap-break-word whitespace-normal border-b border-gray-200 p-4">
                {collaborator.correo ?? EMPTY_VALUE}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
