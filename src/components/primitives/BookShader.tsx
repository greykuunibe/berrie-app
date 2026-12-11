import { ShaderBackground } from "@components/primitives/ShaderBackground";
import { BOOK_SHADER_VARIANTS } from "./bookShaderAccent";

export interface BookShaderProps {
  bookOrder: number;
  className?: string;
}

export function BookShader({ bookOrder, className }: BookShaderProps) {
  const idx =
    ((bookOrder - 1) % BOOK_SHADER_VARIANTS.length + BOOK_SHADER_VARIANTS.length) %
    BOOK_SHADER_VARIANTS.length;
  const variant = BOOK_SHADER_VARIANTS[idx];
  return (
    <div className={`w-full h-full ${className ?? ""}`}>
      <ShaderBackground {...variant} />
    </div>
  );
}
