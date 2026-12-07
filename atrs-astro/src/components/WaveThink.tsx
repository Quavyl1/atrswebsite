"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes } from "react";

// Fallback for NoInfer across all TypeScript versions
type SafeNoInfer<T> = [T][T extends any ? 0 : never];

export interface WaveThinkProps extends Omit<HTMLAttributes<HTMLDivElement>, "color"> {
  /** Number of bars in the row (3–32). */
  bars?: number;
  /** Width of each bar in px. Width and gap shrink together if the row would overflow. */
  barWidth?: number;
  /** Space between bars in px. */
  gap?: number;
  /** Corner radius of each bar in px; half the width makes pills. */
  radius?: number;
  /** Height of a resting bar in px. */
  minHeight?: number;
  /** Height of a bar at the peak of the motion in px. */
  maxHeight?: number;
  /** Seconds one sway of the row takes; it repeats seamlessly. */
  duration?: number;
  /** How far apart neighboring bars sway, in seconds of the loop. */
  stagger?: number;
  /** Where the bars grow from: `center` up and down from the middle, `bottom` up from a shared floor. */
  align?: WaveAlign;
  /** Canvas size in px (the loader is square). */
  size?: number;
  /** Bar color, any CSS color. */
  color?: string;
  /** Opacity of resting bars (0–1). Bars at the peak are always 1. */
  minOpacity?: number;
  /** Coast to a stop on the current frame. Turning it back off eases the animation back up to speed. */
  paused?: boolean;
  /** Accessible name; the wrapper is role="status". */
  label?: string;
}

/** Only think is on screen. One object for every frame, so drawing allocates nothing. */
const MIX: WaveMix = { think: 1 };

function scene() {
  return waveScene<WaveSettings, never>(() => MIX);
}

export function WaveThink({
  bars = 9,
  barWidth = 5,
  gap = 5,
  radius = 2.5,
  minHeight = 12,
  maxHeight = 44,
  duration = 2.4,
  stagger = 0.28,
  align = "center",
  size = 88,
  color = "#F2B705",
  minOpacity = 0.35,
  paused = false,
  label = "Projects delivered pulse animation",
  ...rest
}: WaveThinkProps) {
  const settings: WaveSettings = { bars, barWidth, gap, radius, minHeight, maxHeight, duration, stagger, align, size, color, minOpacity, paused };
  return <LoaderCanvas settings={settings} targets={waveTargets} shape={waveShape} settle={waveSettle} scene={scene} label={label} {...rest} />;
}

export default WaveThink;

let probe: CanvasRenderingContext2D | null = null;

/** Resolves any CSS color to sRGB [r, g, b, a] by painting it into one pixel, so it can be blended. */
function parseColor(color: string): [number, number, number, number] {
  probe ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!probe) return [242, 183, 5, 1]; // #F2B705 default
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = "#000";
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a / 255];
}

/** A CSS color as glide targets, so a color change blends instead of jumping. */
function colorTargets(color: string) {
  const [red, green, blue, alpha] = parseColor(color);
  return { red, green, blue, alpha };
}

/** The blended color as an opaque CSS color; its alpha is applied per dot through globalAlpha. */
function rgb(v: { red: number; green: number; blue: number }) {
  return `rgb(${v.red} ${v.green} ${v.blue})`;
}

/** A CSS `cubic-bezier(x1, y1, x2, y2)` as a function of progress 0..1. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const ax = 3 * x1 - 3 * x2 + 1;
  const bx = 3 * x2 - 6 * x1;
  const cx = 3 * x1;
  const ay = 3 * y1 - 3 * y2 + 1;
  const by = 3 * y2 - 6 * y1;
  const cy = 3 * y1;
  const curveX = (s: number) => ((ax * s + bx) * s + cx) * s;
  const curveY = (s: number) => ((ay * s + by) * s + cy) * s;
  const slopeX = (s: number) => (3 * ax * s + 2 * bx) * s + cx;
  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let s = t;
    for (let i = 0; i < 6; i++) {
      const dx = curveX(s) - t;
      const slope = slopeX(s);
      if (Math.abs(dx) < 1e-6) return curveY(s);
      if (Math.abs(slope) < 1e-6) break;
      s -= dx / slope;
    }
    let lo = 0;
    let hi = 1;
    s = t;
    for (let i = 0; i < 20; i++) {
      const x = curveX(s);
      if (Math.abs(x - t) < 1e-6) break;
      if (x < t) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return curveY(s);
  };
}

const easeOut = cubicBezier(0.23, 1, 0.32, 1);
const easeInOut = cubicBezier(0.77, 0, 0.175, 1);

const SETTLE = 0.12;
const FADE_SETTLE = 0.075;
const BLEND_SETTLE = 0.15;
const STOP_SETTLE = 0.15;
const START_SETTLE = 0.2;

type Glide = { value: number; velocity: number; target: number };

function glide(value: number): Glide {
  return { value, velocity: 0, target: value };
}

function snap(g: Glide) {
  g.value = g.target;
  g.velocity = 0;
}

function stepGlide(g: Glide, dt: number, time: number) {
  if (g.value === g.target && g.velocity === 0) return false;
  const omega = 2 / time;
  const x = omega * dt;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = g.value - g.target;
  const temp = (g.velocity + omega * change) * dt;
  g.velocity = (g.velocity - omega * temp) * decay;
  g.value = g.target + (change + temp) * decay;
  if (Math.abs(g.value - g.target) < 1e-3 && Math.abs(g.velocity) < 1e-3) snap(g);
  return true;
}

type Values<K extends string> = Record<K | "size" | "rate", number>;

interface Frame<S, K extends string, L> {
  settings: S;
  v: Values<K>;
  layers: { shape: L; fade: number }[];
  size: number;
  reduced: boolean;
}

interface Scene<S, K extends string, L> {
  advance?(dt: number, frame: Frame<S, K, L>): void;
  draw(ctx: CanvasRenderingContext2D, frame: Frame<S, K, L>): void;
}

interface LoaderCanvasProps<S extends { size: number; paused: boolean }, K extends string, L>
  extends Omit<HTMLAttributes<HTMLDivElement>, "color"> {
  settings: S;
  targets: (s: SafeNoInfer<S>) => Record<K, number>;
  shape?: {
    key: (s: SafeNoInfer<S>) => string;
    build: (s: SafeNoInfer<S>) => L;
    morph?: (from: L, to: L, fade: number) => void;
    settle?: number;
  };
  settle?: Partial<Record<SafeNoInfer<K> | "size", number>>;
  pause?: { stop: number; start: number };
  scene: () => Scene<SafeNoInfer<S>, K, L>;
  label: string;
}

function LoaderCanvas<S extends { size: number; paused: boolean }, K extends string, L>({
  settings,
  targets,
  shape,
  settle,
  pause,
  scene,
  label,
  className,
  style,
  ...rest
}: LoaderCanvasProps<S, K, L>) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [initialSize] = useState(settings.size);
  const latest = useRef({ settings, targets, shape, settle, pause, scene });
  const wakeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    latest.current = { settings, targets, shape, settle, pause, scene };
    wakeRef.current?.();
  });

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrapper || !canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const { settings: first, shape: shapeOf, scene: makeScene } = latest.current;
    const sceneNow = makeScene();
    const glides = {} as Record<string, Glide>;
    const v = {} as Values<K>;
    let shapes = shapeOf ? [{ key: shapeOf.key(first), shape: shapeOf.build(first), fade: glide(1) }] : [];
    const frameInfo: Frame<S, K, L> = { settings: first, v, layers: [], size: 1, reduced: reduceMotion.matches };
    let shownSize = -1;
    let frame = 0;
    let last = 0;
    let onScreen = false;
    const visible = () => onScreen && document.visibilityState === "visible";

    const targetsNow = () => {
      const { settings: s, targets } = latest.current;
      return { ...targets(s), size: s.size, rate: s.paused ? 0 : 1 } as Record<string, number>;
    };
    for (const [k, value] of Object.entries(targetsNow())) glides[k] = glide(value);
    const glideKeys = Object.keys(glides);
    const glideList = glideKeys.map((k) => glides[k]);
    const layers: { shape: L; fade: number }[] = [];
    frameInfo.layers = layers;

    const read = () => {
      for (let i = 0; i < glideKeys.length; i++) (v as Record<string, number>)[glideKeys[i]] = glideList[i].value;
      frameInfo.settings = latest.current.settings;
      layers.length = shapes.length;
      for (let i = 0; i < shapes.length; i++) {
        const layer = (layers[i] ??= { shape: shapes[i].shape, fade: 0 });
        layer.shape = shapes[i].shape;
        layer.fade = shapes[i].fade.value;
      }
      frameInfo.size = Math.max(1, v.size);
      frameInfo.reduced = reduceMotion.matches;
    };

    const sync = () => {
      const { settings: s, shape: shapeOf } = latest.current;
      for (const [k, value] of Object.entries(targetsNow())) glides[k].target = value;
      if (shapeOf) {
        const key = shapeOf.key(s);
        if (key !== shapes[shapes.length - 1].key) {
          for (const shape of shapes) shape.fade.target = 0;
          const fade = glide(0);
          fade.target = 1;
          const prev = shapes[shapes.length - 1];
          const next = { key, shape: shapeOf.build(s), fade };
          shapeOf.morph?.(prev.shape, next.shape, prev.fade.value);
          shapes.push(next);
        }
      }
      if (reduceMotion.matches) {
        glides.rate.target = 0;
        for (const g of Object.values(glides)) snap(g);
        for (const shape of shapes) snap(shape.fade);
      }
    };

    const draw = () => {
      read();
      const size = frameInfo.size;
      if (size !== shownSize) {
        shownSize = size;
        wrapper.style.width = wrapper.style.height = `${size}px`;
        canvas.style.width = canvas.style.height = `${size}px`;
        const px = Math.round(size * dpr);
        if (canvas.width !== px || canvas.height !== px) canvas.width = canvas.height = px;
      }
      ctx.setTransform(canvas.width / size, 0, 0, canvas.width / size, 0, 0);
      ctx.clearRect(0, 0, size, size);
      sceneNow.draw(ctx, frameInfo);
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      let moving = false;
      const times: Partial<Record<string, number>> = latest.current.settle ?? {};
      const pauseTimes = latest.current.pause;
      for (let i = 0; i < glideKeys.length; i++) {
        const k = glideKeys[i];
        const g = glideList[i];
        const time =
          k === "rate"
            ? g.target > 0
              ? (pauseTimes?.start ?? START_SETTLE)
              : (pauseTimes?.stop ?? STOP_SETTLE)
            : (times[k] ?? SETTLE);
        if (stepGlide(g, dt, time)) moving = true;
      }
      const shapeSettle = latest.current.shape?.settle ?? BLEND_SETTLE;
      let gone = false;
      for (const shape of shapes) {
        if (stepGlide(shape.fade, dt, shapeSettle)) moving = true;
        if (shape.fade.target <= 0 && shape.fade.value <= 0) gone = true;
      }
      if (gone) shapes = shapes.filter((shape) => shape.fade.target > 0 || shape.fade.value > 0);

      if (sceneNow.advance) {
        read();
        sceneNow.advance(dt, frameInfo);
      }
      draw();
      frame = visible() && (moving || glides.rate.value > 0) ? requestAnimationFrame(tick) : 0;
    };

    const wake = () => {
      sync();
      if (frame || !visible()) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    };

    const sleepOrWake = () => {
      if (visible()) wake();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    const observer = new IntersectionObserver(
      (entries) => {
        onScreen = entries[entries.length - 1].isIntersecting;
        sleepOrWake();
      },
      { rootMargin: "64px" },
    );
    observer.observe(wrapper);

    wakeRef.current = wake;
    reduceMotion.addEventListener("change", wake);
    document.addEventListener("visibilitychange", sleepOrWake);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      wakeRef.current = null;
      observer.disconnect();
      reduceMotion.removeEventListener("change", wake);
      document.removeEventListener("visibilitychange", sleepOrWake);
    };
  }, []);

  const wrapperStyle: CSSProperties = { width: initialSize, height: initialSize, ...style };

  return (
    <div ref={wrapperRef} role="status" aria-label={label} className={className} style={wrapperStyle} {...rest}>
      <canvas ref={canvasRef} style={{ width: initialSize, height: initialSize, display: "block" }} />
    </div>
  );
}

interface WaveSettings {
  bars: number;
  barWidth: number;
  gap: number;
  radius: number;
  minHeight: number;
  maxHeight: number;
  duration: number;
  stagger: number;
  size: number;
  color: string;
  minOpacity: number;
  paused: boolean;
  align?: WaveAlign;
  progress?: number;
  steps?: number;
  current?: number;
}

type WaveAlign = "center" | "bottom";

type WaveAnimation = "think" | "idle" | "process" | "load" | "read" | "write" | "upload" | "edit" | "plan" | "reason" | "search" | "ping";

const WAVE_ANIMATIONS: WaveAnimation[] = ["think", "idle", "process", "load", "read", "write", "upload", "edit", "plan", "reason", "search", "ping"];

const WAVE_SPEND: Record<WaveAnimation, { grow: number; up: number }> = {
  think: { grow: 1, up: 0 },
  idle: { grow: 1, up: 0 },
  process: { grow: 1, up: 0 },
  load: { grow: 1, up: 0 },
  read: { grow: 0.35, up: 0 },
  write: { grow: 1, up: 0 },
  upload: { grow: 1, up: 1 },
  edit: { grow: 1, up: 0 },
  plan: { grow: 1, up: 0 },
  reason: { grow: 1, up: 0 },
  search: { grow: 1, up: 0 },
  ping: { grow: 1, up: 0 },
};

function waveTargets(s: WaveSettings) {
  return {
    ...colorTargets(s.color),
    barWidth: s.barWidth,
    gap: s.gap,
    radius: s.radius,
    minHeight: s.minHeight,
    maxHeight: s.maxHeight,
    duration: s.duration,
    stagger: s.stagger,
    minOpacity: s.minOpacity,
    bottom: s.align === "bottom" ? 1 : 0,
    determinate: s.progress === undefined ? 0 : 1,
    progress: Math.min(1, Math.max(0, s.progress ?? 0)),
    steps: Math.min(8, Math.max(2, s.steps ?? 3)),
    current: Math.max(0, s.current ?? 1),
  };
}

type WaveKey = keyof ReturnType<typeof waveTargets>;

const waveSettle: Partial<Record<WaveKey | "size", number>> = {
  red: FADE_SETTLE,
  green: FADE_SETTLE,
  blue: FADE_SETTLE,
  alpha: FADE_SETTLE,
  minOpacity: FADE_SETTLE,
  barWidth: SETTLE,
  gap: SETTLE,
  radius: SETTLE,
  minHeight: SETTLE,
  maxHeight: SETTLE,
  duration: SETTLE,
  stagger: SETTLE,
  bottom: SETTLE,
  determinate: SETTLE,
  progress: SETTLE,
  steps: SETTLE,
  current: SETTLE,
  size: SETTLE,
};

function waveCountOf(s: WaveSettings) {
  return Math.min(32, Math.max(3, Math.round(s.bars)));
}

const waveShape = {
  key: (s: WaveSettings) => String(waveCountOf(s)),
  build: waveCountOf,
  settle: FADE_SETTLE,
};

type WaveMix = Partial<Record<WaveAnimation, number>>;

const WAVE_TAU = Math.PI * 2;
const WAVE_POP_ATTACK = 0.2;
const WAVE_WRITE_BURST = 3;
const WAVE_WRITE_INK = 0.35;
const WAVE_EDIT_SPOTS = [0.3, 0.8, 0.1, 0.6, 0.95, 0.45];
const WAVE_EDIT_REACH = 2;
const WAVE_EDIT_FALLOFF = 0.45;
const WAVE_SEEK_KEYS = [0, 0.42, 0.28, 0.72, 0.58, 1, 0.6, 0.74, 0.3, 0.44, 0];
const WAVE_PLAN_DONE = 0.4;
const WAVE_IDLE_DEPTH = 0.22;

function waveClamp(t: number) {
  return Math.min(1, Math.max(0, t));
}

function waveSwell(local: number, duration: number) {
  return local >= 0 && local < duration ? 0.5 - 0.5 * Math.cos((WAVE_TAU * local) / duration) : 0;
}

function wavePop(u: number) {
  if (u < 0 || u >= 1) return 0;
  return u < WAVE_POP_ATTACK ? easeOut(u / WAVE_POP_ATTACK) : 1 - easeOut((u - WAVE_POP_ATTACK) / (1 - WAVE_POP_ATTACK));
}

function waveSeekLeg(j: number, bars: number, stagger: number) {
  return Math.max(2 * stagger, Math.abs(WAVE_SEEK_KEYS[j + 1] - WAVE_SEEK_KEYS[j]) * (bars - 1) * stagger);
}

interface WaveCycles {
  think: number;
  idle: number;
  process: number;
  load: number;
  read: number;
  write: number;
  upload: number;
  pulse: number;
  edit: number;
  plan: number;
  reason: number;
  seek: number;
  ping: number;
  writeBurst: number;
  writeWipe: number;
}

type WaveClock = Exclude<keyof WaveCycles, "writeBurst" | "writeWipe">;

const WAVE_CLOCKS: readonly WaveClock[] = ["think", "idle", "process", "load", "read", "write", "upload", "pulse", "edit", "plan", "reason", "seek", "ping"];

function waveCyclesInto(out: WaveCycles, bars: number, v: Values<WaveKey>) {
  const stagger = Math.max(0.01, v.stagger);
  const duration = Math.max(0.05, v.duration);
  const sweep = (bars - 1) * stagger;
  let seek = 0;
  for (let j = 0; j < WAVE_SEEK_KEYS.length - 1; j++) seek += waveSeekLeg(j, bars, stagger);
  const pause = WAVE_WRITE_BURST * stagger;
  const burst = WAVE_WRITE_BURST * stagger + pause;
  const lastKey = Math.floor((bars - 1) / WAVE_WRITE_BURST) * burst + ((bars - 1) % WAVE_WRITE_BURST) * stagger;
  const wipe = lastKey + duration + pause;
  out.think = duration;
  out.idle = duration;
  out.process = duration;
  out.load = sweep + 2 * duration;
  out.read = sweep + duration + 3 * stagger;
  out.write = wipe + sweep / 2 + duration + pause;
  out.writeBurst = burst;
  out.writeWipe = wipe;
  out.upload = 2 * (sweep + 2 * duration);
  out.pulse = 4 * duration;
  out.edit = WAVE_EDIT_SPOTS.length * (duration + 2 * WAVE_EDIT_REACH * stagger);
  out.plan = (bars / Math.min(8, Math.max(2, v.steps))) * stagger + duration;
  out.reason = sweep + 2 * duration;
  out.seek = seek;
  out.ping = sweep + 6 * duration;
  return out;
}

function waveScene<S extends WaveSettings, K extends string>(mix: (v: Values<K | WaveKey>) => WaveMix): Scene<S, K | WaveKey, number> {
  const phase = { think: 0, idle: 0, process: 0, load: 0, read: 0, write: 0, upload: 0, pulse: 0, edit: 0, plan: 0, reason: 0, seek: 0, ping: 0 } satisfies Record<WaveClock, number>;
  const cycles = { ...phase, writeBurst: 0, writeWipe: 0 } satisfies WaveCycles;
  const live: WaveAnimation[] = [];
  const liveWeight: number[] = [];

  return {
    advance(dt, { v, settings }) {
      waveCyclesInto(cycles, waveCountOf(settings), v);
      for (const k of WAVE_CLOCKS) phase[k] = (phase[k] + (dt * v.rate) / cycles[k]) % 1;
    },
    draw(ctx, { v, size, layers }) {
      const weights = mix(v);
      live.length = 0;
      liveWeight.length = 0;
      for (const name of WAVE_ANIMATIONS) {
        const w = weights[name] ?? 0;
        if (w <= 0) continue;
        live.push(name);
        liveWeight.push(w);
      }
      if (live.length === 0) return;
      const searching = (weights.search ?? 0) > 0;
      const mid = size / 2;
      const bottom = waveClamp(v.bottom);
      const stagger = Math.max(0.01, v.stagger);
      const minOpacity = v.minOpacity;
      const tallest = Math.min(Math.max(1, v.maxHeight), size - 4);
      const rest = Math.min(Math.max(1, v.minHeight), tallest);
      const range = tallest - rest;

      ctx.fillStyle = rgb(v);
      for (const { shape: bars, fade } of layers) {
        let width = Math.max(0.5, v.barWidth);
        let gap = Math.max(0, v.gap);
        const span = bars * width + (bars - 1) * gap;
        if (span > size - 4) {
          const fit = (size - 4) / span;
          width *= fit;
          gap *= fit;
        }
        const left = mid - (bars * width + (bars - 1) * gap) / 2;
        waveCyclesInto(cycles, bars, v);
        const duration = Math.max(0.05, v.duration);
        const last = bars - 1;
        const center = last / 2;

        const thinkT = phase.think;
        const idleTime = phase.idle * cycles.idle;
        const processT = phase.process;
        const loadTime = phase.load * cycles.load;
        const readTime = phase.read * cycles.read;
        const writeTime = phase.write * cycles.write;
        const uploadTime = phase.upload * cycles.upload;
        const drain = cycles.upload / 2;
        const pulse = waveSwell(phase.pulse * cycles.pulse, duration);
        const filled = waveClamp(v.progress) * bars;
        const editSlot = cycles.edit / WAVE_EDIT_SPOTS.length;
        const editTime = phase.edit * cycles.edit;
        const editTurn = Math.min(WAVE_EDIT_SPOTS.length - 1, Math.floor(editTime / editSlot));
        const editSpot = Math.round(WAVE_EDIT_SPOTS[editTurn] * last);
        const editLocal = editTime - editTurn * editSlot;
        const steps = Math.min(8, Math.max(2, v.steps));
        const planTime = phase.plan * cycles.plan;
        const reasonTime = phase.reason * cycles.reason;
        let seekLeft = phase.seek * cycles.seek;
        let seekHead = 0;
        for (let j = 0; searching && j < WAVE_SEEK_KEYS.length - 1; j++) {
          const leg = waveSeekLeg(j, bars, stagger);
          if (seekLeft <= leg || j === WAVE_SEEK_KEYS.length - 2) {
            const u = waveClamp(seekLeft / leg);
            seekHead = (WAVE_SEEK_KEYS[j] + (WAVE_SEEK_KEYS[j + 1] - WAVE_SEEK_KEYS[j]) * easeInOut(u)) * last;
            break;
          }
          seekLeft -= leg;
        }
        const seekWidth = Math.max(1, duration / stagger);
        const pingTime = phase.ping * cycles.ping;
        const half = center * stagger;
        const pingBack = half + 3 * duration;

        for (let i = 0; i < bars; i++) {
          const fromCenter = last > 0 ? Math.abs(i - center) / center : 0;
          let grow = 0;
          let up = 0;
          let glow = 0;
          let floor = 0;

          for (let a = 0; a < live.length; a++) {
            const name = live[a];
            const w = liveWeight[a];
            let lift = 0;
            let light: number | undefined;
            switch (name) {
              case "think": {
                const o = (i * stagger) / duration;
                const a = 0.5 + 0.5 * Math.sin(WAVE_TAU * (thinkT + o));
                const b = 0.5 + 0.5 * Math.sin(WAVE_TAU * (2 * thinkT - 2.3 * o + 0.3));
                const c = 0.5 + 0.5 * Math.sin(WAVE_TAU * (3 * thinkT + 3.7 * o + 0.7));
                const taper = 0.55 + 0.45 * Math.cos((Math.PI / 2) * fromCenter);
                lift = taper * (0.1 + 0.9 * (0.5 * a + 0.3 * b + 0.2 * c) ** 1.6);
                break;
              }
              case "idle": {
                const local = (((idleTime - Math.abs(i - center) * stagger) % cycles.idle) + cycles.idle) % cycles.idle;
                lift = WAVE_IDLE_DEPTH * (0.5 - 0.5 * Math.cos((WAVE_TAU * local) / cycles.idle));
                light = lift / WAVE_IDLE_DEPTH;
                break;
              }
              case "process":
                lift = 0.5 - 0.5 * Math.cos(WAVE_TAU * (processT - (i * stagger) / duration));
                break;
              case "load":
                lift = waveSwell(loadTime - i * stagger, duration);
                break;
              case "read":
                lift = waveSwell(readTime - i * stagger, duration);
                break;
              case "write": {
                const key = writeTime - (Math.floor(i / WAVE_WRITE_BURST) * cycles.writeBurst + (i % WAVE_WRITE_BURST) * stagger);
                if (key < 0) break;
                const u = key / duration;
                const stroke = u < WAVE_POP_ATTACK ? easeOut(u / WAVE_POP_ATTACK) : 1 - (1 - WAVE_WRITE_INK) * easeOut(waveClamp((u - WAVE_POP_ATTACK) / (1 - WAVE_POP_ATTACK)));
                lift = stroke * (1 - easeOut(waveClamp((writeTime - cycles.writeWipe - (i * stagger) / 2) / duration)));
                break;
              }
              case "upload": {
                const part = waveClamp(filled - i);
                const leading = i === Math.floor(filled) ? (1 - part) * pulse : 0;
                const loop = easeOut(waveClamp((uploadTime - i * stagger) / duration)) * (1 - easeOut(waveClamp((uploadTime - drain - i * stagger) / duration)));
                lift = v.determinate * (part + leading) + (1 - v.determinate) * loop;
                break;
              }
              case "edit": {
                const d = Math.abs(i - editSpot);
                if (d > WAVE_EDIT_REACH) break;
                lift = WAVE_EDIT_FALLOFF ** d * wavePop((editLocal - d * stagger) / duration);
                break;
              }
              case "plan": {
                const at = (i * steps) / bars;
                const own = Math.floor(at);
                const into = (at - own) * (bars / steps) * stagger;
                const done = waveClamp(v.current - own);
                const running = waveClamp(1 - Math.abs(v.current - own));
                const sweep = running * waveSwell(planTime - into, duration);
                lift = done * WAVE_PLAN_DONE + sweep;
                light = done + sweep;
                break;
              }
              case "reason": {
                const a = waveSwell(reasonTime - i * stagger, duration);
                const b = waveSwell(reasonTime - (last - i) * stagger, duration);
                lift = 1 - (1 - a) * (1 - b);
                break;
              }
              case "search": {
                const d = i - seekHead;
                lift = Math.abs(d) < seekWidth / 2 ? 0.5 + 0.5 * Math.cos((WAVE_TAU * d) / seekWidth) : 0;
                break;
              }
              case "ping": {
                const out = Math.abs(i - center) * stagger;
                lift = Math.max(waveSwell(pingTime - out, duration), waveSwell(pingTime - pingBack - (half - out), duration));
                break;
              }
            }
            const spend = WAVE_SPEND[name];
            grow += w * lift * spend.grow * (1 - spend.up);
            up += w * lift * spend.grow * spend.up;
            floor += w * spend.up;
            glow += w * (light ?? lift);
          }

          const height = rest + range * (grow + up);
          const centered = Math.max(1, mid - (rest + range * grow) / 2 + (range / 2) * waveClamp(floor) - range * up);
          const floored = mid + tallest / 2 - height;
          const top = centered * (1 - bottom) + floored * bottom;
          const corner = Math.min(Math.max(0, v.radius), width / 2, height / 2);

          ctx.globalAlpha = v.alpha * fade * (minOpacity + (1 - minOpacity) * waveClamp(glow));
          ctx.beginPath();
          ctx.roundRect(left + i * (width + gap), top, width, height, corner);
          ctx.fill();
        }
      }
    },
  };
}
