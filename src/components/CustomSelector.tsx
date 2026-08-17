import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Props {
  setItem: (value: string) => void;
  selectedItem: string;
  values: string[];
  placeHolder?: string;
}

const CustomSelector = ({ selectedItem, setItem, values = [], placeHolder = "Seleccionar" }: Props) => {
  return (
    <div className="mb-4 w-full bg-white p-2 rounded-md flex items-center justify-end gap-2">
      <Select
        value={selectedItem}
        onValueChange={(value) => setItem(value)}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder={placeHolder} />
        </SelectTrigger>

        <SelectContent>
          {values.length === 0 ? (
            <div className="p-2 text-sm text-muted-foreground">
              Sin información
            </div>
          ) : (
            values.map((item) => (
              <SelectItem key={item} value={item}>
                {item}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
};

export default CustomSelector;
