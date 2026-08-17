import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface Props {
  setYear: (value: number) => void;
  selectedYear: number;
  years: number[];
}

const YearSelector = ({ selectedYear, setYear, years = [] }: Props) => {
  const currentYear = selectedYear ?? new Date().getFullYear();
  return (
    <div className="mb-4 w-full bg-white p-2 rounded-md flex items-center justify-end gap-2">
      <Select
        value={currentYear.toString()}
        onValueChange={(value) => setYear(Number(value))}
      >
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Selecciona un año" />
        </SelectTrigger>

        <SelectContent>
          {years.length === 0 ? (
            <div className="p-2 text-sm text-muted-foreground">
              Sin información
            </div>
          ) : (
            years.map((year) => (
              <SelectItem key={year} value={year.toString()}>
                {year}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
};

export default YearSelector;
