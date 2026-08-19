import { useEffect } from "react";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Props {
  selectedCuatrimestre: string;
  setSelectedCuatrimestre: (value: string) => void;
}

const FourMonthSelector = ({
  selectedCuatrimestre,
  setSelectedCuatrimestre,
}: Props) => {
  useEffect(() => {
    const currentMonth = new Date().getMonth();

    if (currentMonth < 4) {
      setSelectedCuatrimestre("Primer cuatrimestre");
    } else if (currentMonth < 8) {
      setSelectedCuatrimestre("Segundo cuatrimestre");
    } else {
      setSelectedCuatrimestre("Tercer cuatrimestre");
    }
  }, [setSelectedCuatrimestre]);

  return (
    <div className="text-lg font-semibold mb-4 bg-white p-2 rounded-md w-full">
      <Tabs
        value={selectedCuatrimestre}
        onValueChange={setSelectedCuatrimestre}
      >
        <TabsList className="w-full">
          <TabsTrigger className="cursor-pointer" value="Primer cuatrimestre">
            Primer cuatrimestre
          </TabsTrigger>

          <TabsTrigger className="cursor-pointer" value="Segundo cuatrimestre">
            Segundo cuatrimestre
          </TabsTrigger>

          <TabsTrigger className="cursor-pointer" value="Tercer cuatrimestre">
            Tercer cuatrimestre
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
};

export default FourMonthSelector;
