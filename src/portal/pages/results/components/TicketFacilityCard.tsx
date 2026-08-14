import {
    Card,
    CardContent,
} from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";
import type { Ticket } from "@/interfaces/ticket.interface";
import { handleDate } from "@/lib/handleDate";

interface Props {
    ticket?: Ticket;
}

export function TicketsFacilityCard({
    ticket,
}: Props) {
    if (!ticket) {
        return (
            <Card>
                <CardContent className="flex min-h-32 items-center justify-center">
                    <p className="text-sm text-muted-foreground">
                        No hay tickets registrados.
                    </p>
                </CardContent>
            </Card>
        );
    }
    const getStatusVariant = (
        estado: string,
    ): "default" | "secondary" | "destructive" | "outline" => {
        switch (estado.toLowerCase()) {
            case "finalizado":
            case "cerrado":
            case "resuelto":
                return "default";

            case "pendiente":
                return "secondary";

            case "cancelado":
                return "destructive";

            default:
                return "outline";
        }
    };

    return (
        <div className="mb-4">
        <Card>
            <CardContent className="space-y-3">
                <div
                    key={ticket.id}
                    className="rounded-lg border bg-card p-4 transition-colors hover:bg-muted/50"
                >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                            <h3 className="font-medium capitalize">
                                {ticket.asunto}
                            </h3>

                            <p className="text-sm text-muted-foreground capitalize">
                                {ticket.subgerencia}
                            </p>
                        </div>

                        <Badge
                            variant={getStatusVariant(ticket.estado)}
                            className="w-fit capitalize"
                        >
                            {ticket.estado === "Cerrado" ? "Atendido" : "Abierto"}
                        </Badge>
                    </div>

                    <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                        <div>
                            <p className="text-xs text-muted-foreground">
                                Agente
                            </p>

                            <p className="font-medium capitalize">
                                {ticket.agente || "Sin asignar"}
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-muted-foreground">
                                Ticket
                            </p>

                            <p className="font-medium">
                                #{ticket.id}
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-muted-foreground">
                                Actualización
                            </p>

                            <p className="font-medium">
                                {ticket.fechaActualizacion
                                    ? handleDate(ticket.fechaActualizacion)
                                    : "Sin fecha"}
                            </p>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>

        </div>
    );
}