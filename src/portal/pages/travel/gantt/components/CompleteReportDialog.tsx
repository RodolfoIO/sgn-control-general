import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface Props {
  defaultUrl?: string;
  open: boolean;
  reportName: string;
  isSubmitting: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (completedWork: string, evidenceUrl: string) => Promise<void>;
}

const getValidImageUrl = (value: string) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

const CompleteReportDialog = ({
  defaultUrl = "",
  open,
  reportName,
  isSubmitting,
  onOpenChange,
  onConfirm,
}: Props) => {
  const [evidenceUrl, setEvidenceUrl] = useState(defaultUrl);
  const [urlError, setUrlError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const completedWork = String(formData.get("completed-work") ?? "").trim();
    const validUrl = getValidImageUrl(evidenceUrl.trim());

    if (!validUrl) {
      setUrlError("Ingresa una URL válida que inicie con http:// o https://.");
      return;
    }

    await onConfirm(completedWork, validUrl);
  };

  const handleUrlChange = (value: string) => {
    setEvidenceUrl(value);
    setUrlError(value.trim() && !getValidImageUrl(value.trim())
      ? "Ingresa una URL válida que inicie con http:// o https://."
      : "");
  };

  const previewUrl = getValidImageUrl(evidenceUrl.trim());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Finalizar reporte</DialogTitle>
          <DialogDescription>
            Agrega la evidencia fotográfica para marcar “{reportName}” como
            finalizado.
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="completed-work">Trabajos realizados</Label>
            <Textarea
              id="completed-work"
              name="completed-work"
              placeholder="Describe los trabajos realizados para finalizar la actividad"
              className="min-h-24"
              required
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="evidence-url">URL de la imagen finalizada</Label>
            <Input
              id="evidence-url"
              name="evidence-url"
              type="url"
              value={evidenceUrl}
              onChange={(event) => handleUrlChange(event.target.value)}
              placeholder="https://..."
              required
              aria-invalid={Boolean(urlError)}
              aria-describedby={urlError ? "evidence-url-error" : undefined}
            />
            {urlError && (
              <p id="evidence-url-error" className="text-sm text-destructive">
                {urlError}
              </p>
            )}
          </div>

          {previewUrl && (
            <div className="space-y-2">
              <Label>Vista previa</Label>
              <div className="overflow-hidden rounded-lg border bg-slate-50">
                <img
                  src={previewUrl}
                  alt="Vista previa de la evidencia finalizada"
                  className="max-h-64 w-full object-contain"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Guardando..." : "Finalizar reporte"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CompleteReportDialog;
