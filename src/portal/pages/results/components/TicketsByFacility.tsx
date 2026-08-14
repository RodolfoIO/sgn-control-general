import CustomHeader from "@/components/CustomHeader";
import CustomSelector from "@/components/CustomSelector";
import FourMonthSelector from "@/components/FourMonthSelector";
import YearSelector from "@/components/YearSelector";
import { normalizarTexto } from "@/features/tickets/helpers/normalizacion";
import { useFacilities } from "@/hooks/useFacilities";
import { handleDate } from "@/lib/handleDate";
import { removeAccents } from "@/lib/handleString";
import { useTicketsQuery } from "@/queries/useTicketsQuery";
import { useState } from "react";
import { useParams } from "react-router";
import { TicketsFacilityCard } from "./TicketFacilityCard";

const TicketsByFacility = () => {
    const instalacion = useParams().instalacion;
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [selectedCuatrimestre, setSelectedCuatrimestre] = useState("Primer cuatrimestre");
    const [selectedSubgerencia, setSelectedSubgerencia] = useState("Subgerencia de Gestión Nacional");
    const { facilitiesData } = useFacilities();
    const { data: tickets } = useTicketsQuery();
    const facility = facilitiesData.find(f => normalizarTexto(removeAccents(f.nombre_instalacion)).toLowerCase().replaceAll(" ", "-") === instalacion)
    const years = Array.from(
        { length: 5 },
        (_, i) => new Date().getFullYear() - i,
    );
    const ticketsByFacility = tickets?.filter(t => t.organizacion === facility?.nombre_ticket && t.subgerencia === selectedSubgerencia && t.cuatrimestre === selectedCuatrimestre && t.anio === selectedYear);
    return (
        <>
            <CustomHeader title="Ticket generados y asignados a la Subgerencia de Gestión Nacional" description={`Detalle de ticket generados, asignados y atendidos -  ${facility?.nombre_instalacion} durante el año 2026.`} />
            <CustomSelector values={["Subgerencia de Gestión Nacional", "Subgerencia General de Infraestructura"]} setItem={setSelectedSubgerencia} selectedItem={selectedSubgerencia} />
            <div className="grid grid-cols-3 gap-2">
                <div className="col-span-1">

                    <YearSelector years={years} selectedYear={selectedYear} setYear={setSelectedYear} />
                </div>
                <div className="col-span-2">

                    <FourMonthSelector selectedCuatrimestre={selectedCuatrimestre} setSelectedCuatrimestre={setSelectedCuatrimestre} />
                </div>
            </div>

            <div className="gap-y-4">
                {ticketsByFacility &&
                    ticketsByFacility.map((t) => (
                        <TicketsFacilityCard
                            ticket={t}
                        />
                    ))}
            </div>
        </>
    )
}

export default TicketsByFacility