import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface Props {
    selectedCuatrimestre: string;
    setSelectedCuatrimestre: (value: string) => void;
}

const FourMonthSelector = ({selectedCuatrimestre,setSelectedCuatrimestre}: Props) => {
  return (
    <div className="text-lg font-semibold mb-6 w-full">
          <Tabs
            value={selectedCuatrimestre}
            onValueChange={setSelectedCuatrimestre}
            
          >
            <TabsList
            className="w-full"
            >
              <TabsTrigger value="Primer cuatrimestre">
                Primer cuatrimestre
              </TabsTrigger>

              <TabsTrigger value="Segundo cuatrimestre">
                Segundo cuatrimestre
              </TabsTrigger>

              <TabsTrigger value="Tercer cuatrimestre">
                Tercer cuatrimestre
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
  )
}

export default FourMonthSelector