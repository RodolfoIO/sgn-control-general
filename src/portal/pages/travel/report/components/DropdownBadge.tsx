import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import StatusBadge from "./StatusBadge";
import type { ReportStatus } from "@/interfaces/travels/travelInforms.interface";
import { EDITABLE_REPORT_STATUSES } from "../../helpers/reportStatus";

interface Props {
    status: ReportStatus;
    setValue: (status: ReportStatus)=>void;
}

const DropdownBadge = ({status,setValue}: Props) => {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <StatusBadge status={status} />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {EDITABLE_REPORT_STATUSES.map((s) => (
          <DropdownMenuItem onClick={() => setValue(s)} className="cursor-pointer" key={s}>
            <StatusBadge status={s} />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default DropdownBadge;
