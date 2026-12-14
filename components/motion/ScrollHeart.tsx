"use client";

import { m, useScroll, useSpring, useTransform } from "motion/react";
import { DESKTOP_QUERY, REDUCED_MOTION_QUERY, useMediaQuery } from "@/lib/use-media-query";

/** Simbolo del marchio (cuore + casa) in trasparenza; misura e opacita' in un solo posto. */
const HEART = "/brand/symbol.svg";
const SIZE = "min(46vw, 44rem)";
/**
 * Telefono (dal 14/12/2026): piu' grande in proporzione allo schermo, corsa ridotta cosi' finisce al centro.
 * Dietro ai contenuti non si vedeva (schede a tutta larghezza): sta sopra (z-20, sotto neve z-30 e testata/tab bar z-40),
 * piu' trasparente per non coprire i testi.
 */
const MOBILE_SIZE = "60vw";
const MOBILE_TRAVEL = "-28vw";
const MOBILE_OPACITY = 0.2;
const MOBILE_LAYER = "pointer-events-none fixed right-[-8vw] top-1/2 z-20 select-none";

/**
 * Cuore del marchio fisso sullo sfondo. Scorrendo compare, scivola dal bordo destro verso il centro
 * e si inclina a sinistra; la molla smorza lo scroll della rotellina. Nessun clic intercettato; su desktop dietro tutti i contenuti.
 * Desktop: con movimento ridotto resta fermo e inclinato. Mobile (stesso movimento, misure proprie): con movimento
 * ridotto non viene montato.
 */
export function ScrollHeart() {
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY);
  if (!desktop) {
    if (reduced) return null;
    return <MovingHeart size={MOBILE_SIZE} travel={MOBILE_TRAVEL} peak={MOBILE_OPACITY} className={MOBILE_LAYER} />;
  }
  return reduced ? <StaticHeart /> : <MovingHeart />;
}

/*
 * Sullo sfondo (richiesta del cliente, 20/11/2026: sopra i contenuti dava fastidio). z-index negativo nel contesto
 * radice: si dipinge subito dopo il crema del body e prima di tutto il resto, quindi si vede solo dove la pagina e'
 * crema e passa sotto card, foto e fasce piene. Non serve rendere `main` un contesto di impilamento, che chiuderebbe
 * lightbox e modali sotto la testata.
 */
const layer = "pointer-events-none fixed right-[-8vw] top-1/2 -z-10 select-none";

type MovingHeartProps = { size?: string; travel?: string; peak?: number; className?: string };

function MovingHeart({ size = SIZE, travel = "-36vw", peak = 0.36, className = layer }: MovingHeartProps) {
  const { scrollYProgress } = useScroll();
  const p = useSpring(scrollYProgress, { stiffness: 70, damping: 18, mass: 0.5 });
  const opacity = useTransform(p, [0, 0.04, 0.16, 1], [0, 0, peak, peak]);
  const x = useTransform(p, [0, 1], ["0vw", travel]);
  const rotate = useTransform(p, [0, 1], [14, -36]);
  const scale = useTransform(p, [0, 0.5, 1], [0.78, 1.1, 1.2]);
  return (
    <m.div aria-hidden="true" data-effect="cuore" className={className} style={{ width: size, y: "-50%", x, rotate, scale, opacity }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG decorativo, nessuna variante da generare */}
      <img src={HEART} alt="" className="block h-auto w-full" draggable={false} />
    </m.div>
  );
}

function StaticHeart() {
  return (
    <div aria-hidden="true" data-effect="cuore" className={layer} style={{ width: SIZE, transform: "translate(-12vw, -50%) rotate(-14deg)", opacity: 0.26 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG decorativo */}
      <img src={HEART} alt="" className="block h-auto w-full" draggable={false} />
    </div>
  );
}
