// ScrollToTop.tsx
import { useEffect } from "react";
import { useLocation } from "react-router";

export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "smooth", // cambia a "auto" si no quieres animación
    });
  }, [pathname]);

  return null;
}