import { useRef, useState } from "react";
import { supabase } from "@/supabase/client";
import { useNavigate } from "react-router";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { useAuthStore } from "@/store/auth.store";

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const email = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const setUser = useAuthStore((state) => state.setUser);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
  
    setLoading(true);
    setErrorMsg("");
  
    try {
      // 1. Login
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.current?.value ?? "",
        password: password.current?.value ?? "",
      });
  
      if (error) {
        setErrorMsg(error.message);
        return;
      }
  
      const authUser = data.user;
  
      if (!authUser) {
        setErrorMsg("No se pudo obtener el usuario.");
        return;
      }
  
      // 2. Buscar perfil
      const { data: perfil, error: perfilError } = await supabase
        .from("vw_perfil")
        .select("*")
        .eq("user_id", authUser.id)
        .maybeSingle();
  
      if (perfilError) {
        setErrorMsg("No se pudo cargar el perfil.");
        return;
      }
      // 3. Guardar en Zustand
      setUser({
        id: authUser.id,
        correo: authUser.email ?? "",
        nombres: perfil.nombres,
        apellidos: perfil.apellidos,
        rol: perfil.rol,
        area: perfil.area,
        instalacion: perfil.instalacion,
        region: perfil.region,
        colaborador_id: perfil.colaborador_id,
        es_regional: perfil.es_regional,
        avatar: perfil.avatar ?? "/LOGO-CDAG-MARGEN-CUADRADO.jpg",
      });
  
      // 4. Redirigir
      navigate("/home");
    } catch {
      setErrorMsg("Ocurrió un error inesperado.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle>Inicio de sesion</CardTitle>
          <CardDescription>
            Ingrese su correo electronico para inicio de sesion
          </CardDescription>
          <CardAction>
            <img src="LOGO-CDAG.png" width={32} height={64} />
          </CardAction>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">Correo</FieldLabel>
                <Input
                  ref={email}
                  id="email"
                  type="email"
                  placeholder="ejemplo@cdag.com.gt"
                  required
                />
              </Field>
              <Field>
                <div className="flex items-center">
                  <FieldLabel htmlFor="password">Contraseña</FieldLabel>
                  {/* <a
                    href="#"
                    className="ml-auto inline-block text-sm underline-offset-4 hover:underline"
                  >
                    Olvidaste tu contraseña?
                  </a> */}
                </div>
                <Input ref={password} id="password" type="password" required />
              </Field>

              {errorMsg && <p className="text-red-500 text-sm">Error al iniciar sesión, comuníquese con el administrador de la plataforma.</p>}
              <Field>
                <Button disabled={loading} type="submit">
                  {loading ? "Ingresando..." : "Iniciar sesión"}
                </Button>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
