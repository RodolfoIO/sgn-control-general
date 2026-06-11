import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Form } from "@/components/ui/form";
import { Button } from "@/components/ui/button";

// import { ContactInfoCard } from "./contact-info-card";
// import { LaborInfoCard } from "./labor-info-card";

// import { useCreateCollaborator } from "../hooks/use-create-collaborator";
import z from "zod";
import { PersonalInfoCard } from "./newColaboratorSection/personal-info-card";
import { ProfileUploadCard } from "./newColaboratorSection/profile-upload-card";
import { useNavigate } from "react-router";
import { useCreateCollaboratorMutation } from "@/queries/useCollaboratorQuery";

const collaboratorSchema = z.object({
  nombres: z.string(),
  apellidos: z.string(),
  fecha_nacimiento: z.string(),
  es_femenino: z.boolean(),
  lugar_nacimiento: z.string(),
  dpi: z.string(),
  estado_civil: z.enum(["soltero", "casado", "divorciado", "viudo", "unido"]),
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
    },
  });

  const onSubmit = async (values: CollaboratorFormValues) => {
    const data = await useCreateCollaborator.mutateAsync(values);

    const collaborator = data[0];

    navigate(`/home/personal/colaborador/${collaborator.id}`);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">Nuevo Colaborador</h1>

          <div className="flex gap-2">
            <Button type="button" variant="outline">
              Cancelar
            </Button>

            <Button type="submit">Guardar</Button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <PersonalInfoCard form={form} />
            {/* <ContactInfoCard form={form} /> */}
          </div>

          <div className="lg:col-span-4 space-y-6">
            <ProfileUploadCard />
            {/* <LaborInfoCard form={form} /> */}
          </div>
        </div>
      </form>
    </Form>
  );
}
