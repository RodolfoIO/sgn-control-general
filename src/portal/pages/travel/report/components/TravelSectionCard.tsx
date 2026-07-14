import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Pencil, Plus } from 'lucide-react';

interface Props {
  title: string;
  onEdit?: () => void;
  onAdd?: () => void;
  addLabel?: string;
  children: React.ReactNode;
  canEdit?: boolean;
}

export default function TravelSectionCard({ title, onEdit, onAdd, addLabel = 'Agregar', children, canEdit }: Props) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-base">{title}</CardTitle>
        <div className="flex items-center gap-2">
          {onEdit && canEdit && (
            <Button size="sm" variant="outline" onClick={onEdit}>
              <Pencil className="h-3.5 w-3.5 mr-1" /> Editar
            </Button>
          )}
          {onAdd && canEdit && (
            <Button size="sm" onClick={onAdd}>
              <Plus className="h-3.5 w-3.5 mr-1" /> {addLabel}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
