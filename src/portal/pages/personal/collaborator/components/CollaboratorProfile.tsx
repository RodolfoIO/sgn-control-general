import { useMemo, useState } from "react";
import {
  Avatar,
  // AvatarImage,
  AvatarFallback,
} from "@/components/ui/avatar";
// import { Badge } from '@/components/ui/badge';
import PersonalSection from "./sections/PersonalSection";
import {
  useCollaboratorsQuery,
  useContactInformationMutation,
  useCancelScheduledPositionMutation,
  useCancelScheduledTerminationMutation,
  usePersonalInformationMutation,
} from "@/queries/personal/useCollaboratorQuery";
import type {
  Collaborator,
  Contacto,
} from "@/interfaces/personal/collaborator.interface";
import ContactSection from "./sections/ContactSection";
import EmergencyContactsSection from "./sections/EmergencyContactsSection";
import { Badge } from "@/components/ui/badge";
import EducationSection from "./sections/EducationSection";
import { Button } from "@/components/ui/button";
import DeactivateCollaborator from "./DeactivateCollaborator";
import AsignCollaborator from "./AsignCollaborator";
import ReactivateCollaborator from "./ReactivateCollaborator";
import WorkHistorySection from "./sections/WorkHistorySection";
import ChildrenSection from "./sections/ChildrenSection";
import { useAuthStore } from "@/store/auth.store";
import { useFacilities } from "@/hooks/useFacilities";
import { getFacilitiesAvailableToUser } from "@/portal/pages/travel/gantt/helpers/facilityReportAccess";
import { canUserViewRegionalCollaborator } from "../../collaborators/helpers/collaboratorAccess";
import { useGetPermissionsByPage } from "@/hooks/usePermissions";
import FinalizeCollaboratorPosition from "./FinalizeCollaboratorPosition";
import { toast } from "sonner";
import type { HistorialPlazasColaborador } from "@/interfaces/personal/collaborator.interface";
import { handleDate } from "@/lib/handleDate";

// import VacationsSection from './sections/VacationsSection';
// import JustificationsSection from './sections/JustificationsSection';

interface Props {
  id: string;
  canEdit?: boolean;
  canDelete?: boolean;
  // onChange: (updated: Collaborator) => void;
}

function getInitials(name: string) {
  return name
    .split(",")
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

export default function CollaboratorProfile({ id, canEdit, canDelete }: Props) {
  const user = useAuthStore((state) => state.user);
  const [openDelete, setOpenDelete] = useState(false);
  const [openAsign, setOpenAsign] = useState(false);
  const [openFinalize, setOpenFinalize] = useState(false);
  const [openReactivate, setOpenReactivate] = useState(false);
  const collaboratorPermissions = useGetPermissionsByPage("colaborador", user);
  const plazaPermissions = useGetPermissionsByPage("plazas", user);
  const canManagePlacements = Boolean(
    collaboratorPermissions.canEdit ||
      collaboratorPermissions.canDelete ||
      plazaPermissions.canEdit ||
      plazaPermissions.canDelete,
  );
  const canManageUnassigned = Boolean(
    collaboratorPermissions.canEdit || collaboratorPermissions.canDelete,
  );

  const { data, isLoading: isCollaboratorsLoading } = useCollaboratorsQuery(id);
  const { facilitiesData, isLoading: isFacilitiesLoading } = useFacilities();
  const availableFacilityIds = useMemo(
    () =>
      new Set(
        getFacilitiesAvailableToUser(facilitiesData, user).map(
          (facility) => facility.id,
        ),
      ),
    [facilitiesData, user],
  );
  const collaborator = data?.[0];
  const canViewCollaborator = Boolean(
    collaborator &&
      (collaborator.id === user?.colaborador_id ||
        (collaborator.instalacion_id
          ? availableFacilityIds.has(collaborator.instalacion_id) &&
            canUserViewRegionalCollaborator(
              collaborator,
              user,
              facilitiesData,
            )
          : canManageUnassigned)),
  );
  const isLoading = isCollaboratorsLoading || isFacilitiesLoading;
  const updatePersonalInformation = usePersonalInformationMutation(id);
  const updateContactInformation = useContactInformationMutation(id);
  const cancelScheduledTermination =
    useCancelScheduledTerminationMutation(collaborator?.id ?? id);
  const cancelScheduledPosition = useCancelScheduledPositionMutation();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const terminationDate = collaborator?.fecha_baja_programada
    ? new Date(`${collaborator.fecha_baja_programada}T12:00:00`)
    : null;
  const hasActiveScheduledTermination = Boolean(
    terminationDate && terminationDate >= today,
  );

  const handlePersonalInformationUpdate = (payload: Partial<Collaborator>) => {
    updatePersonalInformation.mutate(payload);
  };

  const handleContactInformation = async (
    payload: Partial<Contacto>,
  ): Promise<void> => {
    await updateContactInformation.mutateAsync(payload);
  };

  const handleCancelScheduledTermination = async () => {
    try {
      await cancelScheduledTermination.mutateAsync(
        "Cancelación solicitada desde el expediente",
      );
      toast.success("La baja programada fue cancelada.");
    } catch {
      toast.error("No fue posible cancelar la baja programada.");
    }
  };

  const handleCancelScheduledPosition = async (
    asignacion: HistorialPlazasColaborador,
  ) => {
    try {
      await cancelScheduledPosition.mutateAsync({
        colaborador_plaza_id: asignacion.id,
        motivo: "Cancelación solicitada desde el expediente",
      });
      toast.success("La asignación programada fue cancelada.");
    } catch {
      toast.error("No fue posible cancelar la asignación programada.");
    }
  };
  return (
    <div className="flex flex-col h-full">
      {isLoading ? (
        "Cargando información del colaborador..."
      ) : collaborator && canViewCollaborator ? (
        <div>
          <div className="flex items-center justify-between px-6 py-5 bg-white border-b rounded-lg shrink-0">
            <div className="flex items-center gap-6">
              <Avatar className="h-20 w-20 shrink-0">
                <AvatarFallback className="text-xl font-semibold bg-primary/10 text-primary">
                  {getInitials(
                    collaborator.nombres + " " + collaborator.apellidos,
                  )}
                </AvatarFallback>
              </Avatar>

              <div className="flex flex-col gap-1">
                <h1 className="text-xl font-bold text-foreground">
                  {collaborator.nombres} {collaborator.apellidos}
                </h1>

                <p className="text-sm text-muted-foreground">
                  {collaborator.puesto ?? "Sin asignar"}
                </p>

                <Badge
                  variant="secondary"
                  className={`w-fit ${
                    collaborator.instalacion ?? "bg-red-300"
                  }`}
                >
                  {collaborator.instalacion ?? "Sin asignar"}
                </Badge>

                <Badge
                  variant="secondary"
                  className={`w-fit ${
                    collaborator.es_activo ? "bg-green-300" : "bg-red-300"
                  }`}
                >
                  {collaborator.es_activo ? "Activo" : "Inactivo"}
                </Badge>
                {collaborator.asignacion_programada && (
                  <Badge variant="secondary" className="w-fit bg-amber-100">
                    Próxima plaza: {collaborator.asignacion_programada.puesto}{" "}
                    desde{" "}
                    {handleDate(collaborator.asignacion_programada.fecha_inicio)}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {(canManagePlacements || canDelete) && (
                <div className="flex flex-wrap gap-2">
                  {collaborator.fecha_baja_programada && (
                    <p className="w-full text-sm font-medium text-amber-700">
                      Baja programada:{" "}
                      {handleDate(collaborator.fecha_baja_programada)}
                    </p>
                  )}
                  <Button
                    className="bg-green-600"
                    disabled={!collaborator.es_activo || !canManagePlacements}
                    type="button"
                    onClick={() => setOpenAsign(true)}
                  >
                    {collaborator.colaborador_plaza_id
                      ? "Cambiar plaza"
                      : "Asignar plaza"}
                  </Button>

                  <Button
                    disabled={
                      !collaborator.colaborador_plaza_id ||
                      !canManagePlacements
                    }
                    type="button"
                    variant="outline"
                    onClick={() => setOpenFinalize(true)}
                  >
                    Finalizar plaza
                  </Button>

                  <Button
                    disabled={
                      !collaborator.es_activo ||
                      !canDelete ||
                      hasActiveScheduledTermination
                    }
                    variant="destructive"
                    type="button"
                    onClick={() => setOpenDelete(true)}
                  >
                    Dar de baja
                  </Button>

                  {!collaborator.es_activo &&
                    canDelete &&
                    !hasActiveScheduledTermination && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setOpenReactivate(true)}
                      >
                        Reactivar
                      </Button>
                    )}

                  {hasActiveScheduledTermination && canDelete && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCancelScheduledTermination}
                      disabled={cancelScheduledTermination.isPending}
                    >
                      Cancelar baja programada
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div>
            <div className="p-6 @container">
              <div className="grid grid-cols-1 @lg:grid-cols-2 gap-6">
                <PersonalSection
                  data={collaborator}
                  canEdit={canEdit}
                  onSave={handlePersonalInformationUpdate}
                />

                <ContactSection
                  data={collaborator.contacto}
                  canEdit={canEdit}
                  onSave={handleContactInformation}
                />

                <EmergencyContactsSection
                  data={collaborator.contactos_emergencia}
                  canEdit={canEdit}
                  canDelete={canDelete}
                  colaborador_id={collaborator.id}
                />

                <EducationSection
                  data={collaborator.informacion_academica}
                  canEdit={canEdit}
                  canDelete={canDelete}
                  colaborador_id={collaborator.id}
                />

                <WorkHistorySection 
                  data={collaborator.historial_plazas}
                  onCancelScheduled={
                    canManagePlacements
                      ? handleCancelScheduledPosition
                      : undefined
                  }
                  cancellingId={
                    cancelScheduledPosition.variables?.colaborador_plaza_id ??
                    null
                  }
                />

                <ChildrenSection 
                  data={collaborator.hijos_colaborador}
                  colaborador_id={collaborator.id}
                  canEdit={canEdit}
                />
              </div>
            </div>
          </div>
          <DeactivateCollaborator
            collaborator={collaborator}
            open={openDelete}
            setOpen={setOpenDelete}
          />
          <ReactivateCollaborator
            collaborator={collaborator}
            open={openReactivate}
            setOpen={setOpenReactivate}
          />
          <AsignCollaborator
            collaborator={collaborator}
            open={openAsign}
            setOpen={setOpenAsign}
          />
          <FinalizeCollaboratorPosition
            collaborator={collaborator}
            open={openFinalize}
            setOpen={setOpenFinalize}
          />
        </div>
      ) : (
        "no se encuentra el colaborador"
      )}
    </div>
  );
}
