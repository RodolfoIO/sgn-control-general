import { useRef } from "react";
import Autoplay from "embla-carousel-autoplay";

import { Card, CardContent } from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";

interface ResultCarouselProps {
  images: string[];
}

export function ResultCarousel({ images }: ResultCarouselProps) {
  const plugin = useRef(
    Autoplay({
      delay: 2000,
      stopOnInteraction: false,
      stopOnMouseEnter: false,
      stopOnFocusIn: false,
      stopOnLastSnap: false,
    })
  );

  return (
    <Carousel
      plugins={[plugin.current]}
      className="w-full max-w-40 sm:max-w-xs"
    >
      <CarouselContent>
        {images.map((src, index) => (
          <CarouselItem key={index}>
              <Card className="p-0">
              <CardContent className="flex h-40 sm:h-48 md:h-56 items-center justify-center overflow-hidden p-0">
                  <img
                    src={src}
                    alt="Imagen de resultado"
                    className="h-full w-full rounded-lg object-cover"
                  />
                </CardContent>
              </Card>
          </CarouselItem>
        ))}
      </CarouselContent>

      <CarouselPrevious />
      <CarouselNext />
    </Carousel>
  );
}