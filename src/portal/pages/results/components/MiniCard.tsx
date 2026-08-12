import { Card, CardContent } from "@/components/ui/card";

interface MiniCardProps {
  title: string;
  value: number;
}

const MiniCard = ({ title, value = 0 }: MiniCardProps) => {
  return (
    <Card>
      <CardContent>
        <h3 className="text-gray-700 text-sm mb-2 text-center">
          {title}
        </h3>
        <p className="text-4xl font-bold text-center">{value}</p>
      </CardContent>
    </Card>
  );
};

export default MiniCard;
