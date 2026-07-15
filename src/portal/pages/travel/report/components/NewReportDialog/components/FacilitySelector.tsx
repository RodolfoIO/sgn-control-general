import { Check, ChevronsUpDown } from "lucide-react";

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { Facility } from "@/interfaces/facilities.response";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Props {
  control: any;
  facilities: Facility[];
}

export default function FacilitySelector({ control, facilities }: Props) {
  const groupedFacilities = facilities.reduce(
    (acc, facility) => {
      if (!acc[facility.region]) {
        acc[facility.region] = [];
      }

      acc[facility.region].push(facility);

      return acc;
    },
    {} as Record<string, Facility[]>,
  );

  return (
    <FormField
      control={control}
      name="instalaciones"
      render={({ field }) => (
        <FormItem className="flex flex-col my-4">
          <FormLabel>Instalaciones deportivas</FormLabel>

          <Popover>
            <PopoverTrigger asChild>
              <FormControl>
                <Button
                  variant="outline"
                  role="combobox"
                  className="justify-between"
                >
                  {field.value.length > 0
                    ? `${field.value.length} instalación(es) seleccionada(s)`
                    : "Seleccione instalaciones"}

                  <ChevronsUpDown className="opacity-50 ml-2 h-4 w-4 shrink-0" />
                </Button>
              </FormControl>
            </PopoverTrigger>

            <PopoverContent className="w-full p-0">
              <Command className="max-h-96">
                <CommandInput placeholder="Buscar instalación..." />
                <CommandEmpty>No se encontraron instalaciones.</CommandEmpty>
                <ScrollArea className="h-80">
                  {Object.entries(groupedFacilities)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([region, facilities]) => (
                      <CommandGroup key={region} heading={region}>
                        {facilities
                          .sort((a, b) =>
                            a.nombre_instalacion.localeCompare(
                              b.nombre_instalacion,
                            ),
                          )
                          .map((facility) => {
                            const selected = field.value.includes(facility.id);

                            return (
                              <CommandItem
                                key={facility.id}
                                value={`${facility.nombre_instalacion} ${facility.region}`}
                                onSelect={() => {
                                  if (selected) {
                                    field.onChange(
                                      field.value.filter(
                                        (id: string) => id !== facility.id,
                                      ),
                                    );
                                  } else {
                                    field.onChange([
                                      ...field.value,
                                      facility.id,
                                    ]);
                                  }
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    selected ? "opacity-100" : "opacity-0",
                                  )}
                                />

                                <div className="flex flex-col">
                                  <span>{facility.nombre_instalacion}</span>
                                </div>
                              </CommandItem>
                            );
                          })}
                      </CommandGroup>
                    ))}
                </ScrollArea>
              </Command>
            </PopoverContent>
          </Popover>

          <FormMessage />
        </FormItem>
      )}
    />
  );
}
