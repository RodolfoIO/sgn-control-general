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
  fecha_reprogramacion:            Date | string;
  motivo_reprogramacion:           string;
  url_antes:                       string;
  url_despues:                      string;
  mostrar: string;
  instalacion_deportiva_fomulario: string;
  region:                          Region;
  instalacion_normalizada:         string;
  administrador:                   string;
  municipio:                       string;
  departamento:                    Departamento;
  supabase_instalacion_id:         string;
  url_antes_normalizado:           string;
  url_despues_normalizado:         string;
  anio:                            number;
  cuatrimestre:                    Cuatrimestre;
}

type Cuatrimestre = "Primer cuatrimestre" | "Segundo cuatrimestre" | "Tercer cuatrimestre";


type Departamento = "Alta Verapaz" | "Baja Verapaz" | "Chimaltenango" | "Chiquimula" | "El Progreso" | "Escuintla" | "Guatemala" | "Huehuetenango" | "Izabal" | "Jalapa" | "Jutiapa" | "Petén" | "Quetzaltenango" | "Quiché" | "Retalhuleu" | "San Marcos" | "Sacatepéquez" | "Santa Rosa" | "Sololá" | "Suchitepéquez" | "Totonicapán" | "Zacapa";


type Estado = "Cancelado" | "En ejecución" | "Finalizado" | "Reprogramado";

type Estatus = "En ejecucion" | "Programada" | "Vencida";

type Mes = "Enero" | "Febrero" | "Marzo" | "Abril" | "Mayo" | "Junio" | "Julio" | "Agosto" | "Septiembre" | "Octubre" | "Noviembre" | "Diciembre";

type Region = "Central" | "Metropolitana" | "Norte" | "Occidente" | "Oriente" | "Suroccidente";
