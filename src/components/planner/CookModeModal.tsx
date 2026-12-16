"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  ChefHat,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Timer,
  X,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { keepScreenAwake } from "@/lib/nativeBridge";
import { formatQuantity } from "@/lib/units";
import { cn } from "@/lib/utils";
import type { DisplayUnitSystem, PlannedMealDto } from "@/types/generated";

interface CookModeModalProps {
  meal: PlannedMealDto | null;
  unitSystem: DisplayUnitSystem;
  onClose: () => void;
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function playDoneChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // Ignore audio context restrictions
  }
}

export function CookModeModal({ meal, unitSystem, onClose }: CookModeModalProps) {
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [wakeSupported, setWakeSupported] = useState(true);
  const [preppedIngs, setPreppedIngs] = useState<Record<string, boolean>>({});
  const [doneSteps, setDoneSteps] = useState<Record<number, boolean>>({});
  const [timers, setTimers] = useState<
    Record<number, { remaining: number; total: number; running: boolean }>
  >({});

  const wakeSentinelRef = useRef<{ release: () => Promise<void> } | null>(null);

  // Initialize timers & reset state when meal opens
  useEffect(() => {
    if (!meal) return;
    setPreppedIngs({});
    setDoneSteps({});
    const initial: Record<number, { remaining: number; total: number; running: boolean }> = {};
    for (const st of meal.recipe_detail.steps) {
      if (st.timer_seconds && st.timer_seconds > 0) {
        initial[st.step] = {
          remaining: st.timer_seconds,
          total: st.timer_seconds,
          running: false,
        };
      }
    }
    setTimers(initial);
  }, [meal]);

  // Screen Wake Lock API while Cook Mode is open
  useEffect(() => {
    if (!meal) return;
    let cancelled = false;

    const acquire = async () => {
      if (await keepScreenAwake(true)) {
        if (!cancelled) setWakeLockActive(true);
        return;
      }
      if (!("wakeLock" in navigator)) {
        setWakeSupported(false);
        return;
      }
      try {
        const sentinel = await (
          navigator as unknown as {
            wakeLock: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
          }
        ).wakeLock.request("screen");
        if (cancelled) {
          await sentinel.release();
          return;
        }
        wakeSentinelRef.current = sentinel;
        setWakeLockActive(true);
      } catch {
        setWakeLockActive(false);
      }
    };

    void acquire();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void acquire();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      void keepScreenAwake(false);
      if (wakeSentinelRef.current) {
        void wakeSentinelRef.current.release();
        wakeSentinelRef.current = null;
      }
      setWakeLockActive(false);
    };
  }, [meal]);

  // Tick active step timers every 1s
  useEffect(() => {
    if (!meal) return;
    const anyRunning = Object.values(timers).some((t) => t.running && t.remaining > 0);
    if (!anyRunning) return;

    const id = window.setInterval(() => {
      setTimers((prev) => {
        const next: typeof prev = {};
        for (const [k, t] of Object.entries(prev)) {
          const stepNum = Number(k);
          if (t.running && t.remaining > 0) {
            const rem = t.remaining - 1;
            if (rem === 0) {
              playDoneChime();
            }
            next[stepNum] = { ...t, remaining: rem, running: rem > 0 };
          } else {
            next[stepNum] = t;
          }
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [meal, timers]);

  return (
    <AnimatePresence>
      {meal && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          role="dialog"
          aria-modal="true"
          aria-label={`Cook Mode: ${meal.recipe_detail.name}`}
          className="fixed inset-0 z-50 flex flex-col bg-background"
        >
          {/* Top Bar */}
          <header className="border-b border-border bg-card shadow-xs">
            <div className="flex items-center justify-between px-4 py-3.5">
              <div className="min-w-0 pr-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="accent">
                    <ChefHat className="h-3 w-3" /> Hands-Free Cook Mode
                  </Badge>
                  {wakeSupported ? (
                    <Badge variant={wakeLockActive ? "default" : "secondary"}>
                      {wakeLockActive ? (
                        <>
                          <Eye className="h-3 w-3" /> Screen Awake
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3 w-3" /> Wake Lock Ready
                        </>
                      )}
                    </Badge>
                  ) : (
                    <Badge variant="secondary">Wake Lock Unsupported</Badge>
                  )}
                </div>
                <h2 className="font-display mt-1 truncate text-lg font-bold text-foreground">
                  {meal.recipe_detail.name}
                </h2>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <ThemeToggle />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Exit Cook Mode"
                  onClick={onClose}
                  className="rounded-full"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            {/* Cooking Step Progress Bar */}
            {meal.recipe_detail.steps.length > 0 && (
              <div className="h-1 w-full bg-secondary">
                <motion.div
                  className="h-full bg-primary"
                  initial={{ width: 0 }}
                  animate={{
                    width: `${Math.round(
                      (Object.values(doneSteps).filter(Boolean).length /
                        meal.recipe_detail.steps.length) *
                        100,
                    )}%`,
                  }}
                  transition={{ type: "spring", stiffness: 260, damping: 28 }}
                />
              </div>
            )}
          </header>

          {/* Scrollable Body */}
          <div className="mx-auto flex-1 w-full max-w-2xl space-y-6 overflow-y-auto px-4 py-5 pb-20">
            {/* Scaled Prep Checklist */}
            <section className="rounded-2xl border border-border bg-card p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground">
                  Prep Ingredients ({meal.recipe_detail.scaled_servings} servings)
                </h3>
                <span className="text-xs text-muted-foreground">Tap as you prep</span>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {meal.recipe_detail.ingredients.map((ing) => {
                  const checked = Boolean(preppedIngs[ing.ingredient_id]);
                  return (
                    <label
                      key={ing.ingredient_id}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-sm transition-colors",
                        checked
                          ? "border-emerald-200 bg-accent/50 text-muted-foreground line-through dark:border-emerald-500/30"
                          : "border-border bg-secondary/25 text-foreground",
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() =>
                            setPreppedIngs((p) => ({
                              ...p,
                              [ing.ingredient_id]: !p[ing.ingredient_id],
                            }))
                          }
                        />
                        <span className="font-medium">{ing.canonical_name}</span>
                      </span>
                      <span className="text-xs font-bold text-primary">
                        {formatQuantity(ing.scaled_quantity_base, ing.base_unit, unitSystem)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Step-by-Step + Inline Timers */}
            <section className="space-y-3">
              <h3 className="text-sm font-bold text-foreground">Cooking Steps</h3>
              {meal.recipe_detail.steps.map((st) => {
                const timer = timers[st.step];
                const isDone = Boolean(doneSteps[st.step]);
                return (
                  <motion.div
                    key={st.step}
                    layout
                    className={cn(
                      "rounded-2xl border p-4 transition-colors",
                      isDone
                        ? "border-emerald-200 bg-accent/40 opacity-75 dark:border-emerald-500/30"
                        : "border-border bg-card shadow-xs",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setDoneSteps((d) => ({ ...d, [st.step]: !d[st.step] }))
                        }
                        className={cn(
                          "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors cursor-pointer",
                          isDone
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary text-foreground hover:bg-primary/20",
                        )}
                      >
                        {isDone ? <CheckCircle2 className="h-4 w-4" /> : st.step}
                      </button>

                      <div className="flex-1 space-y-3">
                        <p
                          className={cn(
                            "text-base leading-relaxed",
                            isDone && "line-through text-muted-foreground",
                          )}
                        >
                          {st.text}
                        </p>

                        {timer && (
                          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 dark:border-amber-500/30 dark:bg-amber-500/15">
                            <Timer
                              className={cn(
                                "h-4 w-4 text-amber-700 dark:text-amber-300",
                                timer.running && "animate-pulse",
                              )}
                            />
                            <span className="font-mono text-sm font-bold text-amber-950 dark:text-amber-100">
                              {formatSeconds(timer.remaining)}
                            </span>
                            {timer.remaining === 0 && (
                              <Badge variant="accent">Timer Done!</Badge>
                            )}
                            <div className="ml-auto flex gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant={timer.running ? "secondary" : "default"}
                                className="h-8 px-2.5 text-xs"
                                onClick={() =>
                                  setTimers((prev) => ({
                                    ...prev,
                                    [st.step]: {
                                      ...prev[st.step],
                                      running: !prev[st.step].running,
                                    },
                                  }))
                                }
                              >
                                {timer.running ? (
                                  <>
                                    <Pause className="h-3.5 w-3.5" /> Pause
                                  </>
                                ) : (
                                  <>
                                    <Play className="h-3.5 w-3.5" /> Start
                                  </>
                                )}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 px-2 text-xs"
                                onClick={() =>
                                  setTimers((prev) => ({
                                    ...prev,
                                    [st.step]: {
                                      ...prev[st.step],
                                      remaining: prev[st.step].total,
                                      running: false,
                                    },
                                  }))
                                }
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </section>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
