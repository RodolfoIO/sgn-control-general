import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useRef } from "react";
import { supabase } from "@/supabase/client";
import { useNavigate } from "react-router";

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const email = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
    e.preventDefault();
    // Aquí puedes agregar la lógica para manejar el inicio de sesión
    const {data, error} = await supabase.auth.signInWithPassword({
      email: email.current?.value ?? "",
      password: password.current?.value ?? "",
    });
    if (error) {
      console.error("Error al iniciar sesión:", error);
    } else {
      console.log("Inicio de sesión exitoso:", data);
    }
navigate("/home");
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
          <form>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">Correo</FieldLabel>
                <Input
                ref={email}
                  id="email"
                  type="email"
                  placeholder="ejemplo@gmail.com"
                  required
                />
              </Field>
              <Field>
                <div className="flex items-center">
                  <FieldLabel htmlFor="password">Contraseña</FieldLabel>
                  <a
                    href="#"
                    className="ml-auto inline-block text-sm underline-offset-4 hover:underline"
                  >
                    Olvidaste tu contraseña?
                  </a>
                </div>
                <Input ref={password} id="password" type="password" required />
              </Field>
              <Field>
                  <Button type="submit" onClick={handleSubmit}>
                    Iniciar sesion
                  </Button>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
