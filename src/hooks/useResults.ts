import {
  useManualActivitiesQuery,
  useMejorasActivitiesQuery,
} from "@/queries/useManualActivitiesQuery";
import { useTicketsQuery } from "@/queries/useTicketsQuery";

interface Props {
    year: number;
    cuatrimestre: string;
}

const regiones = [
    "Metropolitana",
    "Central",
    "Norte",
    "Oriente",
    "Occidente",
    "Suroccidente",
  ];

export const useResults = ({ year, cuatrimestre }: Props) => {
  const { data: manualActivities } = useManualActivitiesQuery();
  const { data: mejorasActivities } = useMejorasActivitiesQuery();
  const { data: tickets } = useTicketsQuery();

    const filteredTickets = tickets?.filter(
      (ticket) =>
        ticket.anio === year &&
        ticket.cuatrimestre === cuatrimestre,
    );

    const filteredManualActivities = manualActivities?.data.filter(
      (activity) =>
        activity.anio === year &&
        activity.cuatrimestre === cuatrimestre,
    );

    const filteredMejorasActivities = mejorasActivities?.filter(
      (activity) =>
        activity.anio === year &&
        activity.cuatrimestre === cuatrimestre,
    );

  

  const resultByRegion = regiones.map((region) => {
    const ticketsInRegion = {
        total: filteredTickets?.filter(
            (ticket) => ticket.region === region,
          ).length || 0,
        done: filteredTickets?.filter(
            (ticket) => ticket.region === region && (ticket.estado === "Cerrado" || ticket.estado === "Respondido"),
          ).length || 0,
        inProgress: filteredTickets?.filter(
            (ticket) => ticket.region === region && ticket.estado === "Abierto",
          ).length || 0,
    };
    const manualActivitiesInRegion = {
        total: filteredManualActivities?.filter(
            (activity) => activity.region === region,
          ).length || 0,
        done: filteredManualActivities?.filter(
            (activity) => activity.region === region && activity.estado === "Finalizado",
          ).length || 0,
        inProgress: filteredManualActivities?.filter(
            (activity) => activity.region === region && activity.estado !== "Finalizado",
          ).length || 0,
    };
    const mejorasActivitiesInRegion = {
        total: filteredMejorasActivities?.filter(
            (activity) => activity.region === region,
          ).length || 0,
        done: filteredMejorasActivities?.filter(
            (activity) => activity.region === region ).length || 0,
        inProgress: 0,
    };

    return {
      region,
      tickets: ticketsInRegion,
      manualActivities: manualActivitiesInRegion,
      mejorasActivities: mejorasActivitiesInRegion,
    };
  });

  return {
    regiones,
    resultByRegion,
  };
};
