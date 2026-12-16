import { Children, isValidElement, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

export function FeatureCoverGrid({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const cards = Children.toArray(children);

  return (
    <motion.div
      layout={!reduceMotion}
      className="grid w-full grid-cols-1 items-start gap-6 pb-20 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
      style={{
        maxWidth: 1346,
      }}
      transition={
        reduceMotion
          ? { duration: 0.01 }
          : { type: "spring", stiffness: 460, damping: 36, mass: 0.7 }
      }
    >
      {cards.map((card, index) => (
        <motion.div
          key={
            isValidElement(card)
              ? card.key ?? `feature-card-${index}`
              : `feature-card-${index}`
          }
          layout={!reduceMotion}
          className="min-w-0"
          style={{
            width: "100%",
            maxWidth: 250,
          }}
          transition={
            reduceMotion
              ? { duration: 0.01 }
              : { type: "spring", stiffness: 460, damping: 36, mass: 0.7 }
          }
        >
          {card}
        </motion.div>
      ))}
    </motion.div>
  );
}
