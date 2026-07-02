import { useRegisterDataQuery } from "@/queries/useRegisterDataQuery";

const AuthorizationPage = () => {
  const { data } = useRegisterDataQuery();
  const { rolesAreas } = data || { rolesAreas: [] };
  const roles = rolesAreas.filter((item) => item.tipo === "rol");
  const areas = rolesAreas.filter((item) => item.tipo === "area");
  return (
    <div className="p-6">
  <div className="overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
    <table className="min-w-full border-collapse">
      <thead className="bg-slate-100">
        <tr>
          <th className="px-4 py-3 text-left text-sm font-semibold">Rol</th>
          <th className="px-4 py-3 text-left text-sm font-semibold">Área</th>
          <th className="px-4 py-3 text-center text-sm font-semibold">Ver</th>
          <th className="px-4 py-3 text-center text-sm font-semibold">Editar</th>
          <th className="px-4 py-3 text-center text-sm font-semibold">Eliminar</th>
        </tr>
      </thead>

      <tbody>
      <tr
              key={`todos`}
              className="border-t hover:bg-slate-50 transition-colors"
            >
              <td className="px-4 py-3">Todos</td>
              <td className="px-4 py-3">Todos</td>
              <td className="px-4 py-3 text-center">
                <input type="checkbox" className="h-4 w-4 cursor-pointer" />
              </td>
              <td className="px-4 py-3 text-center">
                <input type="checkbox" className="h-4 w-4 cursor-pointer" />
              </td>
              <td className="px-4 py-3 text-center">
                <input type="checkbox" className="h-4 w-4 cursor-pointer" />
              </td>
            </tr>
        {roles.map((rol) =>
          areas.map((area) => (
            <tr
              key={`${rol.id}-${area.id}`}
              className="border-t hover:bg-slate-50 transition-colors"
            >
              <td className="px-4 py-3">{rol.rol}</td>
              <td className="px-4 py-3">{area.rol}</td>
              <td className="px-4 py-3 text-center">
                <input type="checkbox" className="h-4 w-4 cursor-pointer" />
              </td>
              <td className="px-4 py-3 text-center">
                <input type="checkbox" className="h-4 w-4 cursor-pointer" />
              </td>
              <td className="px-4 py-3 text-center">
                <input type="checkbox" className="h-4 w-4 cursor-pointer" />
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  </div>
</div>
  );
};

export default AuthorizationPage;
