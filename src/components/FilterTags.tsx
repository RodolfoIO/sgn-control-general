import { Badge } from "@/components/ui/badge";
import clsx from "clsx";

interface Props {
  tag: string;
  color: "blue" | "green" | "sky" | "purple" | "red";
  active?: boolean;
  onClick?: () => void;
}

export function FilterTags({ tag, color, active, onClick }: Props) {
  const baseStyles =
    "cursor-pointer transition-all duration-200 hover:scale-105";

  const variants = {
    blue: active
      ? "bg-blue-600 text-white"
      : "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",

    green: active
      ? "bg-green-600 text-white"
      : "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300",

    sky: active
      ? "bg-sky-600 text-white"
      : "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",

    purple: active
      ? "bg-purple-600 text-white"
      : "bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300",

    red: active
      ? "bg-red-600 text-white"
      : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
  };

  return (
    <Badge
      onClick={onClick}
      className={clsx(baseStyles, variants[color])}
    >
      {tag}
    </Badge>
  );
}