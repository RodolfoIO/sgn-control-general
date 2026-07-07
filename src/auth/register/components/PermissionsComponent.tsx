import { useState } from "react";

import { usePagesQuery } from "@/queries/auth/usePagesQuery";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import PermissionsTable from "./PermissionsTable";

const PermissionsComponent = () => {
  const { data: pagesData } = usePagesQuery();

  const [pageSelected, setPageSelected] = useState("");

  return (
    <div className="p-6">
      <Select value={pageSelected} onValueChange={setPageSelected}>
        <SelectTrigger className="w-full mb-4 bg-white capitalize">
          <SelectValue placeholder="Seleccionar página" />
        </SelectTrigger>

        <SelectContent>
          {pagesData?.map((page) => (
            <SelectItem key={page.id} value={page.id} className="capitalize">
              {page.nombre}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {pageSelected ? (
        <PermissionsTable pageSelected={pageSelected} />
      ) : (
        <div className="container flex items-center justify-center mx-auto mt-8 bg-white p-4 rounded-lg shadow-md h-100">
          <div className="text-center text-gray-500">
            Selecciona una página para ver los permisos
          </div>
        </div>
      )}
    </div>
  );
};

export default PermissionsComponent;
