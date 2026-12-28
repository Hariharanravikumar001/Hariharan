import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

export function RevealSection({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  if (reduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.4, delay, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedHeroGreeting({ name }: { name: string }) {
  const reduced = useReducedMotion();

  if (reduced) {
    return (
      <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#172B4D] sm:text-5xl">
        Hello, I am <span className="text-[#2563EB]">{name}</span>.
      </h1>
    );
  }

  return (
    <motion.h1
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="font-display text-4xl font-extrabold tracking-tight text-[#172B4D] sm:text-5xl"
    >
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35, delay: 0.08 }}
      >
        Hello, I am{' '}
      </motion.span>
      <span className="relative inline-block text-[#2563EB]">
        <motion.span
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.18, ease: 'easeOut' }}
          className="inline-block"
        >
          {name}
        </motion.span>
        <motion.span
          aria-hidden="true"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.5, delay: 0.38, ease: 'easeOut' }}
          style={{ originX: 0 }}
          className="absolute -bottom-1 left-0 h-[3px] w-full rounded-full bg-[#2563EB]/35"
        />
      </span>
      <span>.</span>
    </motion.h1>
  );
}

export function AnimatedRoleTitle({ roles }: { roles: string[] }) {
  const reduced = useReducedMotion();
  const safeRoles = roles.length > 0 ? roles : ['Technical Support & Product Support Engineer'];
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (safeRoles.length <= 1 || reduced) return;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % safeRoles.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [safeRoles.length, reduced]);

  const current = safeRoles[index % safeRoles.length];

  if (reduced) {
    return <span className="text-[#172B4D]">{safeRoles[0]}</span>;
  }

  return (
    <span className="relative inline-flex min-h-[1.45em] items-center overflow-hidden py-0.5 align-bottom">
      <AnimatePresence mode="wait">
        <motion.span
          key={current}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.32, ease: 'easeOut' }}
          className="inline-block text-[#172B4D]"
        >
          {current}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
