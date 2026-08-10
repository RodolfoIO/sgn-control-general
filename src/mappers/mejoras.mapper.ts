import type { MejorasInterface } from "@/interfaces/mejoras.interface";
import type { MejorasRespose } from "@/interfaces/mejoras.response";

export const mejorasMapper = (mejoras: MejorasRespose): MejorasInterface[] => {
    if (!mejoras) return [];
    if (!mejoras.success) return [];
    const mappedData = mejoras.data.map((mejora) => {
        return {
            id: mejora.actividad_id,
            region: mejora.region,
            instalacion_deportiva: mejora.instalacion_deportiva,
            descripcion: mejora["Descripción del proyecto"],
            detalles: mejora["Detalles de lo realizado"],
            fecha_elaboracion: mejora["Fecha de elaboración"],
            tipo_gestion: mejora["Tipo de gestión"],
            imagen_antes: mejora.url_cloudinary,
            imagen_despues: mejora.url_cloudinary_antes,
            cuatrimestre: mejora.cuatrimestre,
            mes: mejora.mes,
            anio: mejora.anio,
            instalacion_id: mejora.instalacion_id,
        }
    })

    return mappedData;
}