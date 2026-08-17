import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { reportStatus } from "./AddReportDialog";
import StatusBadge from "./StatusBadge";
import type { Priority, ReportStatus } from "@/interfaces/travels/travelInforms.interface";

interface Props {
    status: ReportStatus | Priority;
    setValue: (status: ReportStatus | Priority)=>void;
}

const DropdownBadge = ({status,setValue}: Props) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <StatusBadge status={status} />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {reportStatus.map((s) => (
          <DropdownMenuItem onClick={() => setValue(s)} className="cursor-pointer" key={s}>
            <StatusBadge status={s} />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default DropdownBadge;
