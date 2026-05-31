import * as React from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useRegisterDataQuery } from "@/queries/useRegisterDataQuery";
import { LoaderModal } from "@/components/loader";
import type { NotRegisteredMail } from "@/api/registerData.api";
import { supabase } from "@/supabase/client";

export function UserRegistrationForm() {
  const { data = { emails: [], rolesAreas: [] }, isLoading } = useRegisterDataQuery();
  const [emailOpen, setEmailOpen] = React.useState(false);
  const [selectedEmail, setSelectedEmail] = React.useState("");
  const [inputEmail, setInputEmail] = React.useState("");
  const [selectedRole, setSelectedRole] = React.useState("");
  const [selectedArea, setSelectedArea] = React.useState("");

  const roles = data.rolesAreas
    .filter((ra) => ra.tipo === "rol")
    .map((ra) => ({ value: ra.id, label: ra.rol || "Sin rol" }));

  const areas = data.rolesAreas
    .filter((ra) => ra.tipo === "area")
    .map((ra) => ({ value: ra.id, label: ra.rol || "Sin área" }));

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
    
      const finalEmail = selectedEmail || inputEmail;
    
      if (!finalEmail || !selectedRole || !selectedArea) {
        alert("Por favor complete todos los campos");
        return;
      }
    
      try {
        // 1️⃣ Crear usuario
        const {
          data: authData,
          error: signUpError,
        } = await supabase.auth.signUp({
          email: finalEmail,
          password: "SGN2025+",
        });
    
        if (signUpError) {
          console.error(signUpError);
    
          alert(
            "Error al registrar usuario: " +
              signUpError.message
          );
    
          return;
        }
    
        const userId = authData.user?.id;
    
        if (!userId) {
          alert("No se pudo obtener el ID del usuario.");
          return;
        }
    
        // 2️⃣ Esperar trigger de creación de perfil
        await new Promise((resolve) =>
          setTimeout(resolve, 5000)
        );
    
        // 3️⃣ Actualizar perfil usando user_id
        const { error: updateError } = await supabase
          .from("perfil")
          .update({
            rol_id: selectedRole,
            area_id: selectedArea,
          })
          .eq("user_id", userId);
    
        if (updateError) {
          console.error(updateError);
    
          alert(
            "Usuario creado, pero ocurrió un error asignando rol y área."
          );
    
          return;
        }
    
        alert("Usuario registrado exitosamente.");
    
        // Limpiar formulario
        setSelectedEmail("");
        setInputEmail("");
        setSelectedRole("");
        setSelectedArea("");
      } catch (error) {
        console.error(error);
    
        alert("Ocurrió un error inesperado.");
      }
    };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Registro de Usuario
        </CardTitle>
        <CardDescription>
          Complete los campos para registrar un nuevo usuario en el sistema
        </CardDescription>

        <CardAction>
          <img src="LOGO-CDAG.png" width={32} height={64} />
        </CardAction>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Selector de Correo (Combobox - permite escribir o seleccionar) */}
          <div className="space-y-2">
            <Label htmlFor="email">Correo electrónico</Label>
            <Popover open={emailOpen} onOpenChange={setEmailOpen}>
              <PopoverTrigger asChild>
                <Button
                  id="email"
                  variant="outline"
                  role="combobox"
                  aria-expanded={emailOpen}
                  className="w-full justify-between font-normal"
                >
                  {selectedEmail ||
                    inputEmail ||
                    "Seleccionar o escribir correo..."}
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-(--radix-popover-trigger-width) p-0">
                <Command>
                  <CommandInput
                    placeholder="Escribir correo..."
                    value={inputEmail}
                    onValueChange={(value) => {
                      setInputEmail(value);
                      setSelectedEmail("");
                    }}
                  />
                  <CommandList>
                    <CommandEmpty>
                      {inputEmail ? (
                        <button
                          type="button"
                          className="w-full px-2 py-1.5 text-sm text-left hover:bg-accent rounded cursor-pointer"
                          onClick={() => {
                            setSelectedEmail(inputEmail);
                            setEmailOpen(false);
                          }}
                        >
                          Usar:{" "}
                          <span className="font-medium">{inputEmail}</span>
                        </button>
                      ) : (
                        "No se encontraron correos"
                      )}
                    </CommandEmpty>
                    <CommandGroup heading="Correos sugeridos">
                      {data.emails?.map((email: NotRegisteredMail) => (
                        <CommandItem
                          key={email.correo_institucional}
                          value={email.correo_institucional}
                          onSelect={(currentValue) => {
                            setSelectedEmail(currentValue);
                            setInputEmail("");
                            setEmailOpen(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 size-4",
                              selectedEmail === email.correo_institucional
                                ? "opacity-100"
                                : "opacity-0",
                            )}
                          />
                          {email.correo_institucional}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* Selector de Rol */}
          <div className="space-y-2">
            <Label htmlFor="role">Rol</Label>
            <Select value={selectedRole} onValueChange={setSelectedRole}>
              <SelectTrigger id="role" className="w-full">
                <SelectValue placeholder="Seleccionar rol..." />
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

          {/* Selector de Área */}
          <div className="space-y-2">
            <Label htmlFor="area">Área</Label>
            <Select value={selectedArea} onValueChange={setSelectedArea}>
              <SelectTrigger id="area" className="w-full">
                <SelectValue placeholder="Seleccionar área..." />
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

          {/* Botón de Registro */}
          <Button type="submit" className="w-full">
            Registrar Usuario
          </Button>
        </form>
      </CardContent>
      <LoaderModal open={isLoading} />
    </Card>
  );
}
