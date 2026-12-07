"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes } from "react";

// Fallback for NoInfer across all TypeScript versions
type SafeNoInfer<T> = [T][T extends any ? 0 : never];

export interface ArcLoadProps extends Omit<HTMLAttributes<HTMLDivElement>, "color"> {
  /** Number of concentric rings (1–6). */
  lines?: number;
  /** Cuts in each ring (1–8). The ring is split into this many equal arcs. */
  cuts?: number;
  /** Angular width of each cut in degrees. */
  cutSpacing?: number;
  /** Gap between neighboring rings in px. */
  lineSpacing?: number;
  /** Stroke width of each ring in px. */
  lineWidth?: number;
  /** Pace of the animation, in turns per second of the outer ring at a steady spin. */
  speed?: number;
  /** Turn neighboring rings in opposite directions. */
  alternate?: boolean;
  /** Canvas size in px (the loader is square). */
  size?: number;
  /** Line color, any CSS color. */
  color?: string;
  /** Opacity of the innermost ring (0–1). The outer ring is always 1. */
  minOpacity?: number;
  /** Coast to a stop on the current frame. Turning it back off eases the animation back up to speed. */
  paused?: boolean;
  /** Accessible name; the wrapper is role="status". */
  label?: string;
}

function scene() {
  const motion = soloArc("load");
  return arcScene<ArcSettings, never>(() => motion);
}

export function ArcLoad({
  lines = 3,
  cuts = 3,
  cutSpacing = 30,
  lineSpacing = 8,
  lineWidth = 1.5,
  speed = 0.3,
  alternate = true,
  size = 160,
  color = "#14202E",
  minOpacity = 0.4,
  paused = false,
  label = "Kilometres covered",
  ...rest
}: ArcLoadProps) {
  const settings: ArcSettings = { lines, cuts, cutSpacing, lineSpacing, lineWidth, speed, alternate, size, color, minOpacity, paused };
  return <LoaderCanvas settings={settings} targets={arcTargets} shape={arcShape} settle={arcSettle} scene={scene} label={label} {...rest} />;
}

export default ArcLoad;

let probe: CanvasRenderingContext2D | null = null;

/** Resolves any CSS color to sRGB [r, g, b, a] by painting it into one pixel, so it can be blended. */
function parseColor(color: string): [number, number, number, number] {
  probe ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!probe) return [20, 32, 46, 1]; // #14202E default
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = "#000"; // An invalid color leaves fillStyle as it was, so start from a known one.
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

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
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

/** Strong ease-out, `cubic-bezier(0.23, 1, 0.32, 1)`: for things arriving or leaving. */
const easeOut = cubicBezier(0.23, 1, 0.32, 1);

/** Strong ease-in-out, `cubic-bezier(0.77, 0, 0.175, 1)`: for things moving or morphing on screen. */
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

type ArcAnimation = "load" | "work" | "plan" | "assemble" | "process" | "run" | "think" | "search" | "write" | "parallel" | "transfer";
const ARC_ANIMATIONS: ArcAnimation[] = ["load", "work", "plan", "assemble", "process", "run", "think", "search", "write", "parallel", "transfer"];

interface ArcSettings {
  lines: number;
  cuts: number;
  cutSpacing: number;
  lineSpacing: number;
  lineWidth: number;
  speed: number;
  alternate: boolean;
  size: number;
  color: string;
  minOpacity: number;
  paused: boolean;
  active?: number;
  progress?: number;
}

function arcTargets(s: ArcSettings) {
  return {
    ...colorTargets(s.color),
    lines: Math.min(6, Math.max(1, Math.round(s.lines))),
    cutSpacing: s.cutSpacing,
    lineSpacing: s.lineSpacing,
    lineWidth: s.lineWidth,
    speed: s.speed,
    direction: s.alternate ? -1 : 1,
    minOpacity: s.minOpacity,
    active: Math.min(6, Math.max(0, s.active ?? 6)),
    determinate: s.progress === undefined ? 0 : 1,
    progress: clamp01(s.progress ?? 0),
  };
}

type ArcKey = keyof ReturnType<typeof arcTargets>;

const arcSettle: Partial<Record<ArcKey | "size", number>> = {
  red: FADE_SETTLE,
  green: FADE_SETTLE,
  blue: FADE_SETTLE,
  alpha: FADE_SETTLE,
  minOpacity: FADE_SETTLE,
  lines: FADE_SETTLE,
  cutSpacing: SETTLE,
  lineSpacing: SETTLE,
  lineWidth: SETTLE,
  size: SETTLE,
  speed: STOP_SETTLE,
  direction: START_SETTLE,
  active: STOP_SETTLE,
  determinate: SETTLE,
  progress: SETTLE,
};

function arcCutsOf(s: ArcSettings) {
  return Math.min(8, Math.max(1, Math.round(s.cuts)));
}

const arcShape = {
  key: (s: ArcSettings) => String(arcCutsOf(s)),
  build: arcCutsOf,
  settle: FADE_SETTLE,
};

type ArcMotion = Record<ArcAnimation, number>;

function soloArc(name: ArcAnimation): ArcMotion {
  const out = {} as ArcMotion;
  for (const a of ARC_ANIMATIONS) out[a] = a === name ? 1 : 0;
  return out;
}

const TAU = Math.PI * 2;
const PERIOD = 2;
const CHASE_MIN = 0.12;
const COMET_FADE = 0.88;

const UNLOCK_TRIES = [
  [1, -1, 2, 1, -2],
  [-2, 1, 1, -1, 2],
  [1, 2, -1, 2, 1],
  [-1, -1, 2, -2, 1],
  [2, 1, -2, 1, -1],
  [-1, 2, 1, -1, -2],
];

const UNLOCK_AT = [0, 0.25, 0.5, 0.75, 1];
const UNLOCK_ALIGN = 1.25;
const UNLOCK_RELEASE = 1.7;
const UNLOCK_TRY = 0.1;
const UNLOCK_SETTLE = 0.14;
const UNLOCK_STAGGER = 0.04;
const WRITE_RATE = 1.5;
const WRITE_DRAW = 0.2;
const WRITE_ERASE = 0.55;
const WRITE_STAGGER = 0.06;
const TASK_PACE = [1, 1.5, 0.5, 1, 1.5, 0.5];
const TASK_BEAT = [2, 3, 4, 3, 2, 4];
const TASK_SURGE = 0.6;
const TASK_DIM = 0.35;
const PROGRESS_TRACK = 0.22;
const PROGRESS_SWEEP = 0.4;
const PROGRESS_EMPTY = 0.5;

interface Pose {
  turn: number;
  len: number;
  dr: number;
  glow: number;
  tail: number;
  dim: number;
  litFrom: number;
  litTo: number;
}

function clamp01(t: number) {
  return Math.min(1, Math.max(0, t));
}

function frac(t: number) {
  return t - Math.floor(t);
}

function arcPart(ctx: CanvasRenderingContext2D, center: number, radius: number, from: number, len: number, at: number, span: number, inside: boolean) {
  const a = (((from - at) % TAU) + TAU) % TAU;
  const windows = inside
    ? [
        [0, span],
        [TAU, TAU + span],
      ]
    : [
        [span, TAU],
        [TAU + span, 2 * TAU],
      ];
  for (const [lo, hi] of windows) {
    const s = Math.max(a, lo);
    const e = Math.min(a + len, hi);
    if (e <= s) continue;
    ctx.moveTo(center + Math.cos(at + s) * radius, center + Math.sin(at + s) * radius);
    ctx.arc(center, center, radius, at + s, at + e);
  }
}

function bump(t: number, width: number) {
  const u = frac(t) / width;
  return u < 1 ? 0.5 - 0.5 * Math.cos(TAU * u) : 0;
}

function arcScene<S extends ArcSettings, K extends string>(motion: (v: Values<K | ArcKey>) => ArcMotion): Scene<S, K | ArcKey, number> {
  let turns = 0;
  const taskClocks = TASK_PACE.map(() => 0);
  const pose: Pose = { turn: 0, len: 0, dr: 0, glow: 0, tail: 0, dim: 0, litFrom: 0, litTo: 0 };
  const turnOf = ARC_ANIMATIONS.map(() => 0);
  const shifts: number[][] = [];
  const pivots: number[] = [];
  const weights: number[] = ARC_ANIMATIONS.map(() => 0);

  const steadyAt = (v: Values<K | ArcKey>) => {
    if (Math.abs(v.direction) !== 1) return false;
    const mix = motion(v);
    let on = 0;
    let full = false;
    for (const name of ARC_ANIMATIONS) {
      if (!(mix[name] > 0)) continue;
      on++;
      full = mix[name] === 1;
    }
    return on === 1 && full;
  };

  return {
    advance(dt, { v }) {
      turns += dt * v.speed * v.rate;
      const steady = steadyAt(v);
      if (steady) turns %= PERIOD;
      for (let j = 0; j < taskClocks.length; j++) {
        taskClocks[j] += dt * v.speed * v.rate * (1 - clamp01(j + 1 - v.active));
        if (steady) taskClocks[j] %= PERIOD;
      }
    },
    draw(ctx, { v, size, layers }) {
      const lineWidth = Math.max(0, v.lineWidth);
      const spacing = Math.max(0, v.lineSpacing);
      const minOpacity = v.minOpacity;
      const count = Math.max(1, v.lines);
      const center = size / 2;
      const outer = Math.max(1, center - lineWidth);
      const color = rgb(v);

      const mix = motion(v);
      let sum = 0;
      let active = 0;
      for (let a = 0; a < ARC_ANIMATIONS.length; a++) {
        sum += weights[a] = Math.max(0, mix[ARC_ANIMATIONS[a]]);
        if (weights[a] > weights[active]) active = a;
      }
      const total = sum || 1;
      const steady = steadyAt(v);

      ctx.lineWidth = lineWidth;
      ctx.lineCap = "round";

      for (let l = 0; l < layers.length; l++) {
        const { shape: cuts, fade: layerFade } = layers[l];
        const newest = l === layers.length - 1;
        const segment = TAU / cuts;
        const cut = Math.min(segment, (Math.max(0, v.cutSpacing) * Math.PI) / 180);

        for (let j = 0; j < Math.ceil(count); j++) {
          const restRadius = outer - j * spacing;
          if (restRadius <= lineWidth / 2) break;
          const presence = Math.min(1, count - j);
          const k = Math.max(0, 1 - j / Math.max(1, count - 1));
          const spin = j % 2 === 0 ? 1 : v.direction;
          const cap = lineWidth / 2 / restRadius;
          const full = Math.max(0, segment - cut - 2 * cap);
          const closed = Math.max(0, segment - 2 * cap);
          const offset = j * (segment / 2) - Math.PI / 2;

          pose.turn = pose.len = pose.dr = pose.glow = pose.tail = pose.dim = pose.litFrom = pose.litTo = 0;
          for (let a = 0; a < ARC_ANIMATIONS.length; a++) {
            const w = weights[a] / total;
            let turn = turns * TAU;
            let len = full;
            let dr = 0;
            let glow = 0;
            let tail = 0;
            let dim = 0;
            let litFrom = 0;
            let litTo = 1;

            switch (ARC_ANIMATIONS[a]) {
              case "work": {
                const x = turns * 2 - j * 0.08;
                const n = Math.floor(x);
                const u = x - n;
                const min = full * CHASE_MIN;
                const run = full - min;
                const head = min + run * easeInOutCubic(clamp01(u / 0.5));
                const back = run * easeInOutCubic(clamp01((u - 0.5) / 0.5));
                const drift = (segment - run) * u;
                len = head - back;
                turn = n * segment + drift + (head + back) / 2 - full / 2;
                break;
              }
              case "plan": {
                const x = turns * 2 - j * 0.12;
                const n = Math.floor(x);
                const move = clamp01((x - n) / 0.4);
                turn = (n + easeInOut(move)) * segment;
                glow = Math.sin(Math.PI * move);
                break;
              }
              case "assemble": {
                const g = bump(turns - j * 0.15, 0.5);
                turn = turns * TAU * 0.5;
                len = full + (closed - full) * g;
                glow = g;
                break;
              }
              case "process": {
                const pull = bump(turns - j * 0.12, 0.4);
                turn = turns * TAU * 0.5;
                dr = -Math.min(spacing * 0.6, restRadius * 0.5) * pull;
                glow = pull;
                break;
              }
              case "run": {
                turn = turns * TAU * 0.5 * (j + 1) - j * (segment / 2);
                break;
              }
              case "think":
                tail = 1;
                break;
              case "search": {
                const u = ((turns % PERIOD) + PERIOD) % PERIOD - j * UNLOCK_STAGGER;
                const moves = UNLOCK_TRIES[j % UNLOCK_TRIES.length];
                const sum = moves.reduce((a, b) => a + b, 0);
                const moveAt = (at: number, span: number) => clamp01((u - at) / span);
                let arcs = 0;
                let moving = 0;
                for (let i = 0; i < moves.length; i++) {
                  const m = moveAt(UNLOCK_AT[i], UNLOCK_TRY);
                  arcs += moves[i] * easeInOut(m);
                  moving = Math.max(moving, Math.sin(Math.PI * m));
                }
                const align = moveAt(UNLOCK_ALIGN, UNLOCK_SETTLE);
                const release = moveAt(UNLOCK_RELEASE, UNLOCK_SETTLE);
                arcs += (-sum - j / 2) * easeInOut(align) + (j / 2) * easeInOut(release);
                turn = arcs * segment;
                glow = Math.max(moving * 0.5, easeInOut(align) * (1 - easeInOut(release)));
                break;
              }
              case "write": {
                const x = turns * WRITE_RATE - j * WRITE_STAGGER;
                const n = Math.floor(x);
                const u = x - n;
                const drawn = easeOut(clamp01(u / WRITE_DRAW));
                const erased = easeOut(clamp01((u - WRITE_ERASE) / WRITE_DRAW));
                const across = clamp01((u - WRITE_ERASE - WRITE_DRAW) / (1 - WRITE_ERASE - WRITE_DRAW));
                len = full * (drawn - erased);
                turn = n * segment - full / 2 + full * erased + len / 2 + (segment - full) * across;
                break;
              }
              case "parallel": {
                const c = taskClocks[j % taskClocks.length];
                const pace = TASK_PACE[j % TASK_PACE.length];
                const beat = (TAU * TASK_BEAT[j % TASK_BEAT.length]) / PERIOD;
                const done = clamp01(j + 1 - v.active);
                turn = TAU * pace * (c + (TASK_SURGE / beat) * Math.sin(beat * c));
                len = full + (closed - full) * done;
                dim = done;
                break;
              }
              case "transfer": {
                if (j > 0) {
                  turn = turns * TAU * 0.5;
                  break;
                }
                turn = segment / 2;
                const u = frac(turns);
                const loopTo = easeInOut(clamp01(u / PROGRESS_SWEEP));
                const loopFrom = easeInOut(clamp01((u - PROGRESS_EMPTY) / PROGRESS_SWEEP));
                litFrom = (1 - v.determinate) * loopFrom;
                litTo = v.determinate * v.progress + (1 - v.determinate) * loopTo;
                break;
              }
            }

            turnOf[a] = turn;
            if (w <= 0) continue;
            pose.len += len * w;
            pose.dr += dr * w;
            pose.glow += glow * w;
            pose.tail += tail * w;
            pose.dim += dim * w;
            pose.litFrom += litFrom * w;
            pose.litTo += litTo * w;
          }

          const shift = (shifts[j] ??= ARC_ANIMATIONS.map(() => 0));
          if (steady && newest) for (let a = 0; a < ARC_ANIMATIONS.length; a++) shift[a] = Math.round((turnOf[a] - turnOf[active]) / segment);
          for (let a = 0; a < ARC_ANIMATIONS.length; a++) {
            if (weights[a] > 0) pose.turn += (turnOf[a] - shift[a] * segment) * (weights[a] / total);
          }
          if (steady && newest) pivots[j] = Math.round(pose.turn / (segment / 2));
          const pivot = (pivots[j] ?? 0) * (segment / 2);
          const rot = offset + spin * (pose.turn - pivot) + pivot;

          const radius = Math.max(lineWidth / 2, restRadius + pose.dr);
          const len = Math.max(0, Math.min(closed, pose.len));
          const rest = minOpacity + (1 - minOpacity) * k;
          const opacity = (rest + (1 - rest) * clamp01(pose.glow)) * (1 - TASK_DIM * clamp01(pose.dim));
          const alpha = v.alpha * layerFade * presence * opacity;

          const whole = len >= closed - 1e-4 && cut <= 1e-4;
          const start = rot - len / 2;
          const fade = COMET_FADE * clamp01(pose.tail) * Math.min(1, Math.abs(spin));

          if (fade > 1e-3 && !whole && len > 0) {
            const gradient = ctx.createConicGradient(start - cap, center, center);
            const lead = spin >= 0;
            const faint = `rgb(${v.red} ${v.green} ${v.blue} / ${1 - fade})`;
            const span = (len + 2 * cap) / segment;
            for (let i = 0; i < cuts; i++) {
              const from = i / cuts;
              const to = from + span / cuts;
              gradient.addColorStop(from, lead ? faint : color);
              gradient.addColorStop(Math.min(1, to), lead ? color : faint);
              if (to < 1) gradient.addColorStop(Math.min(1, to + 1e-4), faint);
            }
            ctx.strokeStyle = gradient;
          } else {
            ctx.strokeStyle = color;
          }

          const litAt = -Math.PI / 2 + clamp01(pose.litFrom) * TAU;
          const litSpan = clamp01(pose.litTo - clamp01(pose.litFrom)) * TAU;
          if (litSpan >= TAU - 1e-4) {
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            if (whole) {
              ctx.arc(center, center, radius, 0, TAU);
            } else if (len > 0) {
              for (let i = 0; i < cuts; i++) {
                const from = start + i * segment;
                ctx.moveTo(center + Math.cos(from) * radius, center + Math.sin(from) * radius);
                ctx.arc(center, center, radius, from, from + len);
              }
            }
            ctx.stroke();
          } else if (len > 0) {
            for (const inside of [true, false]) {
              ctx.globalAlpha = inside ? alpha : alpha * PROGRESS_TRACK;
              ctx.beginPath();
              if (whole) arcPart(ctx, center, radius, start, TAU, litAt, litSpan, inside);
              else for (let i = 0; i < cuts; i++) arcPart(ctx, center, radius, start + i * segment, len, litAt, litSpan, inside);
              ctx.stroke();
            }
          }
        }
      }
    },
  };
}
