import type { ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';

interface GlassCardProps extends HTMLMotionProps<'div'> {
  children: ReactNode;
  className?: string;
  elevated?: boolean;
}

export function GlassCard({
  children,
  className = '',
  elevated = false,
  ...rest
}: GlassCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`${elevated ? 'glass-panel-elevated' : 'glass-panel'} rounded-2xl ${className}`}
      {...rest}
    >
      {children}
    </motion.div>
  );
}
