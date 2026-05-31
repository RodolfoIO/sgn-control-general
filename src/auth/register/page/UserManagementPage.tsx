import { ManagementUsersCard } from "../components/ManagementUserCard";
import { RegisterUserCard } from "../components/RegisterUserCard";

export default function UserManagementPage() {

  return (
    <div className="flex h-dvh w-full overflow-hidden p-4">
      <div className="mx-auto flex h-full w-full max-w-7xl flex-col gap-6 overflow-hidden">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight">
              Administración de Usuarios
            </h1>

            <p className="text-muted-foreground">
              Registre nuevos usuarios y administre roles y áreas del sistema.
            </p>
          </div>

          <div className="flex justify-start sm:justify-end">
            <img
              src="LOGO-CDAG.png"
              alt="Logo CDAG"
              className="h-16 w-auto object-contain"
            />
          </div>
        </div>

        <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[420px_1fr]">
          <RegisterUserCard />

          <ManagementUsersCard />
        </div>
      </div>
    </div>
  );
}
