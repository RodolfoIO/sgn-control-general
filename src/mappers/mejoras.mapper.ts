import type { MejorasInterface } from "@/interfaces/mejoras.interface";
import type { MejorasRespose } from "@/interfaces/mejoras.response";
import { getDirectImageUrl } from "@/lib/handleGoogleLinks";

export const mejorasMapper = (mejoras: MejorasRespose): MejorasInterface[] => {
    if (!mejoras) return [];
    if (!mejoras.success) return [];
    const mappedData = mejoras.data.map((mejora,index) => {
        return {
            id: index + 1,
            region: mejora.region,
            instalacion_deportiva: mejora.instalacion_deportiva,
            descripcion: mejora["Descripción del proyecto"],
            detalles: mejora["Detalles de lo realizado"],
            fecha_elaboracion: mejora["Fecha de elaboración"],
            tipo_gestion: mejora["Tipo de gestión"],
            imagen_antes: getDirectImageUrl(mejora["Imagen de antes proyecto de mejora"]),
            imagen_despues: getDirectImageUrl(mejora["Imagen de evidencia proyecto de mejora"]),
            cuatrimestre: mejora.cuatrimestre,
            mes: mejora.mes,
            anio: mejora.anio,
            instalacion_id: mejora.instalacion_id
        }
    })

    return mappedData;
}