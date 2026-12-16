'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { useHydratedReducedMotion } from '@/lib/hooks/use-hydrated-reduced-motion';

export default function Reveal({
  children,
  className = '',
  delayMs = 0,
  y = 14,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  y?: number;
}) {
  const prefersReduced = useHydratedReducedMotion();

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 1, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{
        duration: prefersReduced ? 0 : 0.45,
        delay: prefersReduced ? 0 : delayMs / 1000,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
