import { Camera } from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useCollaboratorStore } from "@/store/collaborator.store";


export function ProfileUploadCard() {
  const { preview, setPreview } = useCollaboratorStore();

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const url = URL.createObjectURL(file);

    setPreview(url);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Fotografía</CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col items-center gap-4">
        <label className="cursor-pointer">
          <div className="w-32 h-32 rounded-full border flex items-center justify-center overflow-hidden">
            {preview ? (
              <img
                src={preview}
                className="w-full h-full object-cover"
              />
            ) : (
              <Camera className="w-10 h-10 text-muted-foreground" />
            )}
          </div>

          <input
            type="file"
            className="hidden"
            accept="image/*"
            onChange={handleChange}
          />
        </label>
      </CardContent>
    </Card>
  );
}