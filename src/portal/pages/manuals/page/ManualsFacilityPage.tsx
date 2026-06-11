import type { ActivityData } from "@/interfaces/manualActivities.interface";
import { useManualActivitiesQuery } from "@/queries/useManualActivitiesQuery";
import { useParams } from "react-router";
import { ActivityDetails } from "../components/ActivityDetail";
import { Calendar, MapPin } from "lucide-react";

const ManualsFacityPage = () => {
  const instalacion = useParams().instalacion;
  const { data } = useManualActivitiesQuery();
  const activities =
    data?.data.filter(
      (item: ActivityData) =>
        item.instalacion_normalizada.toLowerCase().replace(/\s+/g, "-") ===
        instalacion,
    ) || [];
  return (
    <div>
      <div className="min-h-screen text-(--on-surface)">
        {/* Content Body */}
        <div className="p-4 md:p-8 max-w-360 mx-auto w-full">
          {/* Hero Header Section */}
          <section className="mb-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h3 className="text-2xl md:text-3xl font-bold text-(--on-surface) tracking-tight capitalize">
                  {instalacion?.replaceAll("-", " ")}
                </h3>
                <div className="flex items-center gap-4 mt-2 text-(--on-surface-variant)">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-5 h-5" />
                    <span className="text-sm">Primer cuatrimestre</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <MapPin className="w-5 h-5" />
                    <span className="text-sm">{activities[0].municipio} </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
          <div className="space-y-12">
            {activities.map((activity: ActivityData) => (
              <ActivityDetails
                key={activity.id}
                activity={activity}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ManualsFacityPage;
