import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Form } from "@/components/ui/form";
import { Button } from "@/components/ui/button";

import z from "zod";
import { PersonalInfoCard } from "./newColaboratorSection/personal-info-card";
import { useNavigate } from "react-router";
import { useCreateCollaboratorMutation } from "@/queries/personal/useCollaboratorQuery";
import type { Collaborator } from "@/interfaces/personal/collaborator.interface";

const collaboratorSchema = z.object({
  nombres: z.string(),
  apellidos: z.string(),
  fecha_nacimiento: z.string(),
  es_femenino: z.boolean(),
  lugar_nacimiento: z.string(),
  dpi: z.string(),
  estado_civil: z.enum(["soltero", "casado", "divorciado", "viudo", "unido"]),
  nit: z.string().optional(),
});

export type CollaboratorFormValues = z.infer<typeof collaboratorSchema>;

export function NewCollaboratorForm() {
  const navigate = useNavigate();
  const useCreateCollaborator = useCreateCollaboratorMutation();
  const form = useForm<CollaboratorFormValues>({
    resolver: zodResolver(collaboratorSchema),

    defaultValues: {
      nombres: "",
      apellidos: "",
      fecha_nacimiento: "",
      es_femenino: false,
      lugar_nacimiento: "",
      dpi: "",
      estado_civil: "soltero",
      nit: "",
    },
  });

  const onSubmit = async (values: CollaboratorFormValues) => {
    const payload: Partial<Collaborator> = {
      ...values,
    };

    const data = await useCreateCollaborator.mutateAsync(payload);

    const collaborator = data[0];

    navigate(`/home/personal/colaborador/${collaborator.id}`);
  };
  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="max-w-5xl mx-auto space-y-6"
      >
        <header className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 lg:col-start-3 flex items-center justify-between">
            <h1 className="text-3xl font-bold">Nuevo Colaborador</h1>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/home/personal/colaboradores")}
              >
                Cancelar
              </Button>

              <Button type="submit">Guardar</Button>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 lg:col-start-3 space-y-6">
            <PersonalInfoCard form={form} />
          </div>
        </div>
      </form>
    </Form>
  );
}
