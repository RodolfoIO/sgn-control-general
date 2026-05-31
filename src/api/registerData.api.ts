import { supabase } from "@/supabase/client";

export interface RolArea {
  id: string;
  rol: string | null;
  tipo: string;
}

export interface NotRegisteredMail {
  correo_institucional: string;
}

export interface UserProfile {
  id: string;
  user_id: string;
  nombres: string;
  apellidos: string;
  rol: string | null;
  area: string | null;
  correo_institucional: string;
}

export interface UserRegistrationData {
  notRegisteredEmails: NotRegisteredMail[];
  rolesAreas: RolArea[];
  perfiles: UserProfile[]; // Ajusta el tipo según la estructura real de los perfiles
}

export const fetchRegisterData =
  async (): Promise<UserRegistrationData> => {
    const [
      { data: emailsData = [], error: emailsError },
      { data: rolesAreasData = [], error: rolesAreasError },
      { data: perfilesData = [], error: perfilesError },
    ] = await Promise.all([
      supabase
        .from("vw_correos_sin_perfil")
        .select("correo_institucional"),

      supabase
        .from("vw_roles_areas")
        .select("*"),

      supabase
        .from("vw_perfil")
        .select("*"),
    ]);

    if (emailsError) {
      console.error(
        "Error fetching emails:",
        emailsError
      );

      throw new Error(
        "Error fetching not registered mails"
      );
    }

    if (rolesAreasError) {
      console.error(
        "Error fetching roles/areas:",
        rolesAreasError
      );

      throw new Error(
        "Error fetching roles and areas"
      );
    }

    if (perfilesError) {
      console.error(
        "Error fetching perfiles:",
        perfilesError
      );

      throw new Error(
        "Error fetching user profiles"
      );
    }

    return {
      notRegisteredEmails: emailsData as NotRegisteredMail[],
      rolesAreas: rolesAreasData as RolArea[],
      perfiles: perfilesData as UserProfile[],
    };
  };