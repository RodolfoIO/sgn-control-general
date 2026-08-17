// import {
//   Chart as ChartJS,
//   CategoryScale,
//   LinearScale,
//   BarElement,
//   Title,
//   Tooltip,
//   Legend,
// } from "chart.js";

// import ChartDataLabels from "chartjs-plugin-datalabels";
// import { ResultCarousel } from "./ResultCarousel";
// import MiniCard from "./MiniCard";
// import { CustomChart } from "@/components/CustomChart";
// import { mesesOrden } from "@/hooks/useResults";

// ChartJS.register(
//   CategoryScale,
//   LinearScale,
//   BarElement,
//   Title,
//   Tooltip,
//   Legend,
//   ChartDataLabels,
// );

// interface IngresosData {
//   cantidad: number;
//   mes: string;
// }

// export interface CustomData {
//   total: number;
//   done: number;
//   inProgress: number;
// }

// export interface RegionData {
//   tickets?: CustomData;
//   manualActivities?: CustomData;
//   mejorasActivities?: CustomData;
//   ingresos?: IngresosData[];
// }

// interface Props {
//   region: string;
//   regionData?: RegionData;
// }

// const CustomCardRegion = ({ region, regionData }: Props) => {
//   const chartData = mesesOrden.map((mes) => {
//     const ingreso = regionData?.ingresos?.find(
//       (ingreso) => ingreso.mes === mes,
//     );
//     return {
//       mes,
//       cantidad: ingreso?.cantidad || 0,
//     };
//   });
//   return (
//     <div className="gap-6">
//       <div className="border border-gray-200 rounded-lg overflow-hidden shadow-sm">
//         <div className="bg-[#1e3a5f] text-white px-4 py-3">
//           <h2 className="font-semibold text-lg">Dirección Regional {region}</h2>
//         </div>
//         <div className="p-5">
//           <div className="grid grid-cols-3 gap-4 mb-4">
//             <MiniCard
//               title="Actividades manual de mantenimiento"
//               data={regionData?.manualActivities}
//             />
//             <MiniCard
//               title="Actividades de mejora"
//               data={regionData?.mejorasActivities}
//             />
//             <MiniCard title="Tickets" data={regionData?.tickets} />
//           </div>

//           <p className="text-gray-700 text-sm mb-6">
//             <span className="text-[#1e3a5f] font-semibold">Meta:</span> 100% de
//             cumplimiento de actividades programadas.
//           </p>
//           <div className="flex flex-row mb-6 gap-4">
//             <div className="flex justify-center items-center mx-10">
//               <ResultCarousel
//                 images={[
//                   "https://res.cloudinary.com/do8kq5u81/image/upload/v1786398722/respuestas_forms_mejoras/mejora_26385667_despues.jpg",
//                   "https://res.cloudinary.com/do8kq5u81/image/upload/v1786398723/respuestas_forms_mejoras/mejora_4f853e77_despues.jpg",
//                   "https://res.cloudinary.com/do8kq5u81/image/upload/v1786398725/respuestas_forms_mejoras/mejora_a85391ea_despues.jpg",
//                   "https://res.cloudinary.com/do8kq5u81/image/upload/v1786398728/respuestas_forms_mejoras/mejora_7bfdf282_despues.jpg",
//                   "https://res.cloudinary.com/do8kq5u81/image/upload/v1786398730/respuestas_forms_mejoras/mejora_5ae5351e_despues.jpg",
//                   "https://res.cloudinary.com/do8kq5u81/image/upload/v1786398732/respuestas_forms_mejoras/mejora_c6d4db10_despues.jpg",
//                 ]}
//               />
//             </div>
//             <div className="w-full">
//               {regionData && regionData?.ingresos ? (
//                 <div className="w-full h-60">
//                   <CustomChart
//                     data={chartData}
//                     type="bar"
//                     labelKey="mes"
//                     valueKey="cantidad"
//                     title="Ingresos"
//                     formatAsCurrency
//                   />
//                 </div>
//               ) : (
//                 <p className="text-sm text-gray-500">
//                   No hay información de ingresos disponible.
//                 </p>
//               )}
//             </div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default CustomCardRegion;
