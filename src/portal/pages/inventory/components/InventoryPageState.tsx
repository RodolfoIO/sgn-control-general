import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, PackageOpen } from "lucide-react";

export const InventoryLoadingState = () => (
  <div className="space-y-3" aria-label="Cargando inventario">
    <Skeleton className="h-28 w-full" />
    <Skeleton className="h-16 w-full" />
    <Skeleton className="h-16 w-full" />
  </div>
);

export const InventoryErrorState = ({
  message = "No fue posible cargar la información de inventario.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) => (
  <Card className="border-destructive/30">
    <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
      <AlertCircle className="h-9 w-9 text-destructive" aria-hidden="true" />
      <p className="text-sm text-muted-foreground">{message}</p>
      {onRetry && (
        <Button type="button" variant="outline" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </CardContent>
  </Card>
);

export const InventoryEmptyState = ({
  message,
}: {
  message: string;
}) => (
  <Card>
    <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
      <PackageOpen className="h-9 w-9 text-muted-foreground" aria-hidden="true" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </CardContent>
  </Card>
);
