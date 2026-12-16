"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { usePlannerStore } from "@/store/usePlannerStore";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
}

export function ThemeToggle({ className, showLabel = false }: ThemeToggleProps) {
  const theme = usePlannerStore((s) => s.theme);
  const setTheme = usePlannerStore((s) => s.setTheme);
  const [systemDark, setSystemDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const resolvedDark = theme === "dark" || (theme === "system" && systemDark);

  useEffect(() => {
    if (!mounted) return;
    document.documentElement.classList.toggle("dark", resolvedDark);
    try {
      localStorage.setItem("bucketup-theme", theme);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [mounted, resolvedDark, theme]);

  const handleToggle = () => {
    const next = resolvedDark ? "light" : "dark";
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.classList.toggle("dark", next === "dark");
    setTheme(next);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        root.classList.remove("theme-switching");
      });
    });
  };

  return (
    <motion.button
      type="button"
      data-testid="theme-toggle"
      aria-label={resolvedDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={resolvedDark}
      onClick={handleToggle}
      whileTap={{ scale: 0.92 }}
      className={cn(
        "inline-flex h-8 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-2.5 text-xs font-semibold text-foreground shadow-xs transition-colors hover:bg-secondary cursor-pointer",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {mounted && resolvedDark ? (
          <motion.span
            key="moon"
            initial={{ rotate: -45, scale: 0.6, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={{ rotate: 45, scale: 0.6, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="inline-flex items-center text-amber-300"
          >
            <Sun className="h-3.5 w-3.5" />
          </motion.span>
        ) : (
          <motion.span
            key="sun"
            initial={{ rotate: 45, scale: 0.6, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={{ rotate: -45, scale: 0.6, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="inline-flex items-center text-foreground"
          >
            <Moon className="h-3.5 w-3.5" />
          </motion.span>
        )}
      </AnimatePresence>
      {showLabel && (
        <span className="hidden sm:inline">{mounted && resolvedDark ? "Light" : "Dark"}</span>
      )}
    </motion.button>
  );
}
