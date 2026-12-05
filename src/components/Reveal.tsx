"use client";

import { useEffect, useRef, type ReactNode, type ElementType } from "react";

/** Hace aparecer el contenido con un fundido y desplazamiento al entrar en pantalla. */
export default function Reveal({ children, as: Tag = "div", className = "", delay = 0 }: {
  children: ReactNode; as?: ElementType; className?: string; delay?: number;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.add("is-in"); io.disconnect(); }
    }, { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }}>{children}</Tag>;
}
