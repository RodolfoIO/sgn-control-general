import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import type { Viatico } from "@/interfaces/viatico.interface";
import { handleDate } from "@/lib/handleDate";

interface Props {
  viatico?: Partial<Viatico>;
}

export default function ViaticoCard({
  viatico,
}: Props) {
  if (!viatico) {
    return null;
}
  return (
    <Card className="my-4 p-4 space-y-3">

      <div>
        <Label>Fecha inicio</Label>
        <p>
          {handleDate(viatico.fechaInicio)}
        </p>
      </div>
      <div>

        <Label>Fecha fin</Label>
        <p>
          {handleDate(viatico.fechaFin)}
        </p>
      </div>

      <div>
        <Label>Destino</Label>
        <p>{viatico.destino?.join("-")}</p>
      </div>

      <div>
        <Label>Justificación</Label>
        <p>{viatico.justificacion}</p>
      </div>

    </Card>
  );
}