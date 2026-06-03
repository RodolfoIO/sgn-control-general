export interface ManualsActivitiesResponse {
  success: boolean;
  total:   number;
  data:    ActivityData[];
}

export interface ActivityData {
  id:                              string;
  fecha_hora_inicio_llenado:       Date;
  fecha_hora_fin_llenado:          Date;
  correo_electronico:              string;
  nombre_quien_ingreso:            string;
  area:                            string;
  accion:                          string;
  fecha_inicio:                    string;
  fecha_fin:                       string;
  mes:                             Mes;
  accion_especifica:               string;
  estatus:                         Estatus;
  estado:                          Estado;
  fecha_reprogramacion:            FechaReprogramacionEnum | number;
  motivo_reprogramacion:           string;
  url_antes:                       string;
  ur_despues:                      string;
  instalacion_deportiva_fomulario: string;
  region:                          Region;
  instalacion_normalizada:         string;
  administrador:                   string;
  municipio:                       Municipio;
  departamento:                    Departamento;
  supabase_instalacion_id:         string;
  url_antes_normalizado:           string;
  url_despues_normalizado:         string;
  anio:                            number;
  cuatrimestre:                    Cuatrimestre;
}

export enum Cuatrimestre {
  PrimerCuatrimestre = "Primer cuatrimestre",
  SegundoCuatrimestre = "Segundo cuatrimestre",
  TercerCuatrimestre = "Tercer cuatrimestre",
}

export enum Departamento {
  AltaVerapaz = "Alta Verapaz",
  BajaVerapaz = "Baja Verapaz",
  Chimaltenango = "Chimaltenango",
  Chiquimula = "Chiquimula",
  ElProgreso = "El Progreso",
  Escuintla = "Escuintla",
  Guatemala = "Guatemala",
  Huehuetenango = "Huehuetenango",
  Izabal = "Izabal",
  Jalapa = "Jalapa",
  Jutiapa = "Jutiapa",
  Petén = "Petén",
  Quetzaltenango = "Quetzaltenango",
  Quiché = "Quiché",
  Retalhuleu = "Retalhuleu",
  SANMarcos = "San Marcos",
  Sacatepéquez = "Sacatepéquez",
  SantaRosa = "Santa Rosa",
  Sololá = "Sololá",
  Suchitepéquez = "Suchitepéquez",
  Totonicapán = "Totonicapán",
  Zacapa = "Zacapa",
}

export enum Estado {
  Cancelado = "Cancelado",
  EnEjecución = "En ejecución",
  Finalizado = "Finalizado",
  Reprogramado = "Reprogramado",
}

export enum Estatus {
  EnEjecucion = "En ejecucion",
  Programada = "Programada",
  Vencida = "Vencida",
}

export enum FechaReprogramacionEnum {
  Abril = "abril",
  Empty = "",
  FechaReprogramacionAbril = "Abril",
  Julio = "julio",
  Mayo = "mayo",
}

export enum Mes {
  Abril = "abril",
  Agosto = "agosto",
  Diciembre = "diciembre",
  Enero = "enero",
  Febrero = "febrero",
  Junio = "junio",
  Marzo = "marzo",
  Mayo = "mayo",
}

export enum Municipio {
  AntiguaGuatemala = "Antigua Guatemala",
  Chimaltenango = "Chimaltenango",
  Chiquimula = "Chiquimula",
  Coatepeque = "Coatepeque",
  Cobán = "Cobán",
  Cuilapa = "Cuilapa",
  Escuintla = "Escuintla",
  Guastatoya = "Guastatoya",
  Guatemala = "Guatemala",
  Huehuetenango = "Huehuetenango",
  Jalapa = "Jalapa",
  Jutiapa = "Jutiapa",
  Livingston = "Livingston",
  LosAposentos = "Los Aposentos",
  Mazatenango = "Mazatenango",
  Poptún = "Poptún",
  PuertoBarrios = "Puerto Barrios",
  Quetzaltenango = "Quetzaltenango",
  Quezaltepeque = "Quezaltepeque",
  Retalhuleu = "Retalhuleu",
  SANMarcos = "San Marcos",
  Salamá = "Salamá",
  SantaCrúzDelQuiché = "Santa Crúz del Quiché",
  SantaElena = "Santa Elena",
  SantoTomásDeCastilla = "Santo Tomás de Castilla",
  Sololá = "Sololá",
  Totonicapán = "Totonicapán",
  Zacapa = "Zacapa",
}

export enum Region {
  Central = "Central",
  Metropolitana = "Metropolitana",
  Norte = "Norte",
  Occidente = "Occidente",
  Oriente = "Oriente",
  Suroccidente = "Suroccidente",
}
