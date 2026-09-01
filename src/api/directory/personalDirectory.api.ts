import type {
  PersonalDirectoryEntry,
  PersonalDirectoryResponse,
} from "@/interfaces/directory/personalDirectory.interface";
import { supabase } from "@/supabase/client";

const DIRECTORY_PAGE_SIZE = 1000;

const personalDirectoryColumns = `
  id,
  nombres,
  apellidos,
  es_activo,
  puesto,
  instalacion,
  telefono_institucional:contacto->>telefono_institucional,
  telefono_personal:contacto->>telefono_personal,
  correo_institucional:contacto->>correo_institucional,
  correo_personal:contacto->>correo_personal
`;

const optionalValue = (value: string | null): string | null => {
  const normalizedValue = value?.trim();
  return normalizedValue ? normalizedValue : null;
};

const preferredContactValue = (
  institutionalValue: string | null,
  personalValue: string | null,
): string | null =>
  optionalValue(institutionalValue) ?? optionalValue(personalValue);

const normalizePhoneNumber = (value: string | null): string | null => {
  const normalizedValue = value?.replace(/[-\s]/g, "");
  return normalizedValue ? normalizedValue : null;
};

export const mapPersonalDirectoryEntry = (
  collaborator: PersonalDirectoryResponse,
): PersonalDirectoryEntry => ({
  id: collaborator.id,
  nombre: [collaborator.nombres, collaborator.apellidos]
    .map((value) => value.trim())
    .filter(Boolean)
    .join(" "),
  puesto: optionalValue(collaborator.puesto),
  instalacion: optionalValue(collaborator.instalacion),
  telefono: normalizePhoneNumber(
    preferredContactValue(
      collaborator.telefono_institucional,
      collaborator.telefono_personal,
    ),
  ),
  correo: preferredContactValue(
    collaborator.correo_institucional,
    collaborator.correo_personal,
  ),
});

export const getPersonalDirectory = async (): Promise<
  PersonalDirectoryEntry[]
> => {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Debe iniciar sesión para consultar el directorio.");
  }

  const collaborators: PersonalDirectoryResponse[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("vw_colaboradores")
      .select(personalDirectoryColumns)
      .eq("es_activo", true)
      .order("nombres", { ascending: true })
      .order("apellidos", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + DIRECTORY_PAGE_SIZE - 1);

    if (error) {
      console.error("Error fetching the personal directory:", error);
      throw new Error("No fue posible cargar el directorio de colaboradores.");
    }

    const page = (data ?? []) as unknown as PersonalDirectoryResponse[];
    collaborators.push(...page);

    if (page.length < DIRECTORY_PAGE_SIZE) break;
    from += DIRECTORY_PAGE_SIZE;
  }

  return collaborators.map(mapPersonalDirectoryEntry);
};
