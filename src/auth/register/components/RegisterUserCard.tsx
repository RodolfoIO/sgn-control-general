import { useState } from "react";
import { Check, ChevronsUpDown, Shield } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useRegisterDataQuery } from "@/queries/useRegisterDataQuery";
import { LoaderModal } from "@/components/loader";
import type { NotRegisteredMail } from "@/api/registerData.api";
import { cn } from "@/lib/utils";
import { supabase } from "@/supabase/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQueryClient } from "@tanstack/react-query";

export function RegisterUserCard() {
  const {
    data = {
      notRegisteredEmails: [],
      rolesAreas: [],
      perfiles: [],
    },
    isLoading,
  } = useRegisterDataQuery();

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [emailOpen, setEmailOpen] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState("");
  const [inputEmail, setInputEmail] = useState("");

  const [selectedRole, setSelectedRole] = useState("");
  const [selectedArea, setSelectedArea] = useState("");

  const queryClient = useQueryClient();

  const roles = data.rolesAreas
    .filter((ra) => ra.tipo === "rol")
    .map((ra) => ({
      value: ra.id,
      label: ra.rol || "Sin rol",
    }));

  const areas = data.rolesAreas
    .filter((ra) => ra.tipo === "area")
    .map((ra) => ({
      value: ra.id,
      label: ra.rol || "Sin área",
    }));

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
    
      if (isSubmitting) return;
    
      const finalEmail = selectedEmail || inputEmail;
    
      if (!finalEmail || !selectedRole || !selectedArea) {
        alert("Por favor complete todos los campos");
        return;
      }
    
      try {
        setIsSubmitting(true);
    
        const { error } = await supabase.auth.signUp({
          email: finalEmail,
          password: "SGN2025+",
          options: {
            data: {
              rol_id: selectedRole,
              area_id: selectedArea,
            },
          },
        });
    
        if (error) {
          console.error(error);
    
          alert("Error al registrar usuario: " + error.message);
    
          return;
        }
    
        /*
          Esperar un momento para que:
          - Supabase cree auth.users
          - el trigger cree perfil
          - la vista vw_perfiles se actualice
        */
        await new Promise((resolve) => setTimeout(resolve, 1500));
    
        /*
          Refrescar datos globales
        */
        await queryClient.invalidateQueries({
          queryKey: ["register-data"],
        });
    
        alert("Usuario registrado exitosamente.");
    
        setSelectedEmail("");
        setInputEmail("");
        setSelectedRole("");
        setSelectedArea("");
      } catch (error) {
        console.error(error);
    
        alert("Ocurrió un error inesperado.");
      } finally {
        setIsSubmitting(false);
      }
    };

  return (
    <Card className="flex h-full w-full max-w-md flex-col overflow-hidden">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Registro de Usuario
        </CardTitle>

        <CardDescription>
          Complete los campos para registrar un nuevo usuario en el sistema
        </CardDescription>

        <CardAction />
      </CardHeader>

      <CardContent className="flex-1 overflow-auto">
        <form onSubmit={handleSubmit} className="space-y-6">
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
                  type="button"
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
                      setSelectedEmail(value);
                    }}
                  />

                  <CommandList>
                    <CommandEmpty>
                      {inputEmail ? (
                        <button
                          type="button"
                          className="hover:bg-accent w-full cursor-pointer rounded px-2 py-1.5 text-left text-sm"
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

                    <CommandGroup heading="Correos registrados">
                      {data.notRegisteredEmails?.map(
                        (email: NotRegisteredMail) => (
                          <CommandItem
                            key={email.correo_institucional}
                            value={email.correo_institucional}
                            onSelect={(currentValue) => {
                              setSelectedEmail(currentValue);
                              setInputEmail(currentValue);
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
                        ),
                      )}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2">
            <Label>Rol</Label>

            <Select
              value={selectedRole}
              onValueChange={setSelectedRole}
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
              value={selectedArea}
              onValueChange={setSelectedArea}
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

          <p className="text-xs text-muted-foreground">
            El usuario será creado con contraseña temporal.
          </p>

          <div className="rounded-2xl border bg-muted/40 p-4">
            <div className="flex items-start gap-3">
              <Shield className="mt-0.5 size-4 text-muted-foreground" />

              <div className="space-y-1 text-sm">
                <p className="font-medium">Configuración inicial</p>

                <ul className="space-y-1 text-muted-foreground">
                  <li>• Contraseña temporal: SGN2025+</li>
                  <li>• El perfil se crea automáticamente</li>
                  <li>• El rol y área se asignan automáticamente</li>
                </ul>
              </div>
            </div>
          </div>

          <Button
            type="submit"
            disabled={
              isSubmitting ||
              !selectedEmail ||
              !selectedRole ||
              !selectedArea
            }
            className="h-11 w-full"
          >
            {isSubmitting
              ? "Registrando usuario..."
              : "Registrar usuario"}
          </Button>
        </form>
      </CardContent>

      <LoaderModal open={isLoading || isSubmitting} />
    </Card>
  );
}