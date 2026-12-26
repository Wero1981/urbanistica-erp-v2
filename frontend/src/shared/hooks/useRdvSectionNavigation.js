import { useCallback, useRef } from "react";

/** Desplaza y enfoca la sección sin cambiar el orden de tabulación. */
export default function useRdvSectionNavigation() {
  const contentRef = useRef(null);
  const goToSection = useCallback((key) => {
    const section = contentRef.current?.querySelector(`[data-section="${key}"]`);
    section?.focus({ preventScroll: true });
    section?.scrollIntoView({ block: "start" });
  }, []);
  return { contentRef, goToSection };
}
