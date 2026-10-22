import type { DafaRequest } from "@/interfaces/events/dafaRequest.interface";
import type { EventEntityType, Sport } from "@/interfaces/events/authorizedEvent.interface";

const normalize = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^\p{L}\p{N}]+/gu, " ")
  .toLocaleLowerCase("es-GT")
  .trim();

export const getDafaEntityType = (request: DafaRequest, entities: EventEntityType[]) => {
  const entityName = request.FADN === "Comité Paralímpico Guatemalteco"
    ? "Comité"
    : request.FADN.startsWith("Asociación") ? "Asociación" : "Federación";
  return entities.find((entity) => normalize(entity.nombre) === normalize(entityName)) ?? null;
};

export const getDafaSport = (request: DafaRequest, sports: Sport[]) => {
  if (request.FADN === "Comité Paralímpico Guatemalteco") return null;
  const sportName = request.FADN
    .replace(/^Federación Deportiva Nacional de /, "")
    .replace(/^Asociación Deportiva Nacional de /, "");
  const aliases: Record<string, string> = { Pentatlón: "Pentatlón Moderno" };
  const catalogName = aliases[sportName] ?? sportName;
  return sports.find((sport) => normalize(sport.nombre) === normalize(catalogName)) ?? null;
};
