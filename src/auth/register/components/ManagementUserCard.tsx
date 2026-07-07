import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserCog, Search, BadgeCheck, Shield, FlagIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import { useRegisterDataQuery } from "@/queries/auth/useRegisterDataQuery";
import { LoaderModal } from "@/components/loader";

export function ManagementUsersCard() {
  const { data = { emails: [], rolesAreas: [], perfiles: [] }, isLoading } =
    useRegisterDataQuery();

  const [search, setSearch] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<Record<string, string>>(
    {},
  );

  const [selectedAreas, setSelectedAreas] = useState<Record<string, string>>(
    {},
  );

  const roles = data.rolesAreas
    .filter((ra) => ra.tipo === "rol")
    .map((ra) => ({ value: ra.id, label: ra.rol || "Sin rol" }));

  const areas = data.rolesAreas
    .filter((ra) => ra.tipo === "area")
    .map((ra) => ({ value: ra.id, label: ra.rol || "Sin área" }));

  const filteredUsers = useMemo(() => {
    return data.perfiles.filter((user) => {
      return (
        user.nombres.toLowerCase().includes(search.toLowerCase()) ||
        user?.correo_institucional.toLowerCase().includes(search.toLowerCase())
      );
    });
  }, [data.perfiles, search]);

  return (
    <Card className="flex h-full min-h-0 flex-col overflow-hidden border-0 shadow-lg">
      <CardHeader className="gap-4">
        <div className="flex flex-col gap-3 md:flex-wrap lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              Configuración de Usuarios
            </CardTitle>

            <CardDescription>
              Asigne roles y áreas a usuarios pendientes.
            </CardDescription>
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />

            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar usuario..."
              className="pl-9"
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="min-h-0 flex-1 overflow-hidden">
        <ScrollArea className="h-full pr-4">
          <div className="space-y-4">
            {filteredUsers?.map((user) => (
              <div
                key={user.user_id}
                className="
            rounded-2xl border bg-background p-5
            transition-all hover:shadow-md
            min-h-55
          "
              >
                <div
                  className="
              grid gap-6
              xl:grid-cols-[minmax(0,1fr)_340px]
              items-start
            "
                >
                  {/* INFORMACIÓN USUARIO */}
                  <div className="flex min-w-0 gap-4">
                    <Avatar className="size-12 shrink-0">
                      <AvatarFallback>
                        {user.nombres
                          .split(" ")
                          .map((n) => n[0])
                          .join("")
                          .slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>

                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-base">
                          {user.nombres} {user.apellidos}
                        </h3>

                        <p className="mt-1 truncate text-sm text-muted-foreground">
                          {user.correo_institucional}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {user.rol === "user" && (
                          <div className="flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                            <BadgeCheck className="size-3" />
                            Pendiente
                          </div>
                        )}

                        <div className="flex items-center gap-1 rounded-full border px-3 py-1 text-xs text-muted-foreground">
                          <Shield className="size-3" />
                          {user.rol || "Sin rol"}
                        </div>

                        <div className="flex items-center gap-1 rounded-full border px-3 py-1 text-xs text-muted-foreground">
                          <FlagIcon className="size-3" />
                          {user.area || "Sin área"}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* PANEL DERECHO */}
                  <div
                    className="
                grid gap-3
                sm:grid-cols-2
                xl:grid-cols-1
                w-full
                max-w-85
                xl:justify-self-end
              "
                  >
                    <div className="space-y-2">
                      <Label>Rol</Label>

                      <Select
                        value={selectedRoles[user.user_id] || ""}
                        onValueChange={(value) =>
                          setSelectedRoles((prev) => ({
                            ...prev,
                            [user.user_id]: value,
                          }))
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccionar rol" />
                        </SelectTrigger>

                        <SelectContent>
                          {roles.map((role) => (
                            <SelectItem key={role.value} value={role.value}>
                              {role.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>Área</Label>

                      <Select
                        value={selectedAreas[user.user_id] || ""}
                        onValueChange={(value) =>
                          setSelectedAreas((prev) => ({
                            ...prev,
                            [user.user_id]: value,
                          }))
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Seleccionar área" />
                        </SelectTrigger>

                        <SelectContent>
                          {areas.map((area) => (
                            <SelectItem key={area.value} value={area.value}>
                              {area.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <Button className="h-11 w-full sm:col-span-2 xl:col-span-1">
                      Guardar configuración
                    </Button>
                  </div>
                </div>
              </div>
            ))}

            {filteredUsers.length === 0 && (
              <div
                className="
            flex min-h-55 w-full
            flex-col items-center justify-center
            gap-3 rounded-2xl border bg-muted/30
            p-8 text-center
          "
              >
                <UserCog className="size-10 text-muted-foreground" />

                <div className="space-y-1">
                  <p className="font-medium">No se encontraron usuarios</p>

                  <p className="text-sm text-muted-foreground">
                    Intenta con otro nombre o correo.
                  </p>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
      <LoaderModal open={isLoading} />
    </Card>
  );
}
