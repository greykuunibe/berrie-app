import { useEffect, useRef, useState } from "react";
import { ShaderBackground } from "@components/primitives/ShaderBackground";
import { BOOK_SHADER_VARIANTS } from "./bookShaderAccent";

export interface BookShaderProps {
  bookOrder: number;
  className?: string;
}

export function BookShader({ bookOrder, className }: BookShaderProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isInView, setIsInView] = useState(false);
  const idx =
    ((bookOrder - 1) % BOOK_SHADER_VARIANTS.length + BOOK_SHADER_VARIANTS.length) %
    BOOK_SHADER_VARIANTS.length;
  const variant = BOOK_SHADER_VARIANTS[idx];

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsInView(entry?.isIntersecting ?? false);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className={`w-full h-full ${className ?? ""}`}>
      {isInView && <ShaderBackground {...variant} />}
    </div>
  );
}
