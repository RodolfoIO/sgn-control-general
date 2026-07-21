import { useForm, useWatch } from "react-hook-form";
import { newReportSchema, type NewReportForm } from "./schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useNewReport } from "./hooks/useNewReport";
import { Form } from "@/components/ui/form";
import YearSelector from "@/portal/pages/budget/components/YearSelector";
import ViaticoSelector from "./components/ViaticoSelector";
import ViaticoCard from "./components/ViaticoCard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuthStore } from "@/store/auth.store";
import { useAddNewInformMutation } from "@/queries/travels/useTravelsQuery";
import { useNavigate } from "react-router";

interface Props {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const NewReportDialog = ({ open, setOpen }: Props) => {
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const navigate = useNavigate();

  const { user } = useAuthStore();
  const { filteredViaticos, years } = useNewReport(selectedYear);

  const {mutateAsync} = useAddNewInformMutation();

  const form = useForm<NewReportForm>({
    resolver: zodResolver(newReportSchema),
    defaultValues: {
      anio: selectedYear.toString(),
      viatico_id: "",
      colaborador_id: user?.colaborador_id,
    },
  });

  useEffect(() => {
    form.setValue("anio", selectedYear.toString());
  }, [selectedYear, form]);
  
  const viaticoId = useWatch({
    control: form.control,
    name: "anio",
  });

  const selectedViatico = useMemo(() => {
    return filteredViaticos.find((v) => v.correlativo === viaticoId) ?? null;
  }, [filteredViaticos, viaticoId]);

  const onSubmit = (formData: NewReportForm) => {
    mutateAsync(formData).then((inform)=>navigate(`/home/viaticos/informe/${inform[0].id}`));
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

            <Button className="w-full mt-4" type="submit">
              Crear informe
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default NewReportDialog;
