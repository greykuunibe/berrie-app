interface FooterBlurProps {
  surface?: 0 | 1;
}

export function FooterBlur({ surface = 0 }: FooterBlurProps) {
  return (
    <div
      className="absolute bottom-0 left-0 right-0 h-8 pointer-events-none z-30"
      style={{ background: `linear-gradient(to top, var(--color-surface-${surface}) 20%, transparent)` }}
    />
  );
}
