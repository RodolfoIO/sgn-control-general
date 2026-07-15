import { useForm, useWatch } from "react-hook-form";
import { newReportSchema, type NewReportForm } from "./schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useNewReport } from "./hooks/useNewReport";
import { Form } from "@/components/ui/form";
import YearSelector from "@/portal/pages/budget/components/YearSelector";
import ViaticoSelector from "./components/ViaticoSelector";
import ViaticoCard from "./components/ViaticoCard";
import FacilitySelector from "./components/FacilitySelector";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Props {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const NewReportDialog = ({ open, setOpen }: Props) => {
  const form = useForm<NewReportForm>({
    resolver: zodResolver(newReportSchema),
    defaultValues: {
      viatico_id: "",
      instalaciones: [],
    },
  });

  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const { filteredFacilities, filteredViaticos, years } =
    useNewReport(selectedYear);
  const viaticoId = useWatch({
    control: form.control,
    name: "viatico_id",
  });

  const selectedViatico = useMemo(() => {
    return filteredViaticos.find((v) => v.correlativo === viaticoId) ?? null;
  }, [filteredViaticos, viaticoId]);

  const onSubmit = (formData: any) => {
    console.log(formData);
  };
  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      form.reset();
    }

    setOpen(isOpen);
  };
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Nuevo informe de visita</DialogTitle>
          <DialogDescription>
            Seleccione el viático y las instalaciones.
          </DialogDescription>
        </DialogHeader>

        <YearSelector
          years={years}
          selectedYear={selectedYear}
          setYear={setSelectedYear}
        />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <ViaticoSelector
              control={form.control}
              viaticos={filteredViaticos}
            />

            {selectedViatico && <ViaticoCard viatico={selectedViatico} />}

            <FacilitySelector
              control={form.control}
              facilities={filteredFacilities}
            />

            <Button type="submit">Crear informe</Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default NewReportDialog;
