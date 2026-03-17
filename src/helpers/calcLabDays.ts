export function calcularDiasLaborables(fechaInicio: Date, fechaFin: Date): number {
    let diasHabiles = 0;
    let fechaActual = new Date(fechaInicio);

    while (fechaActual <= fechaFin) {
        // 0 = Domingo, 6 = Sábado [6]
        let diaSemana = fechaActual.getDay();
        if (diaSemana !== 0 && diaSemana !== 6) {
            diasHabiles++;
        }
        // Avanzar al siguiente día
        fechaActual.setDate(fechaActual.getDate() + 1);
    }
    return diasHabiles;
}