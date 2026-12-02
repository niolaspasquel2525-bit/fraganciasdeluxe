import { useEffect, useRef, useState } from "react";

/**
 * Splash de apertura: el anillo del logo se dibuja como trazo y luego el
 * lockup completo hace crossfade a relleno sólido — con las letras de "FD" y
 * del wordmark apareciendo una por una desde el negro, no de golpe — se
 * sostiene un momento y se desvanece para revelar el sitio. Una sola pasada
 * por carga (no es un loader en bucle) — Pausar/Reanudar y Repetir controlan
 * esa misma pasada mientras el splash sigue en pantalla.
 */

const DRAW_MS = 1400;
const CROSSFADE_MS = 600;
const HOLD_MS = 900;
const FADEOUT_MS = 500;
const CROSSFADE_START = DRAW_MS;
const HOLD_START = CROSSFADE_START + CROSSFADE_MS;
const FADEOUT_START = HOLD_START + HOLD_MS;
const TOTAL_MS = FADEOUT_START + FADEOUT_MS;

// Letras de "FD" (en el isotipo) y del wordmark: cada una aparece por separado,
// en cascada, en vez de hacer fade-in todas juntas.
const LETRAS_FD = ["F", "D"];
const FD_STAGGER_MS = 90;
const FD_LETRA_MS = 320;

const WORDMARK = "FRAGANCIAS DELUXE".split("");
const WORD_START_OFFSET = 140;
const WORD_STAGGER_MS = 16;
const WORD_LETRA_MS = 240;

const ease = (v: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, v)));
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function BootLoader() {
  const [reducido, setReducido] = useState(false);
  const [listo, setListo] = useState(false);
  const [oculto, setOculto] = useState(false);
  const [pausado, setPausado] = useState(false);

  const ringRef = useRef<SVGCircleElement>(null);
  const grupoRef = useRef<HTMLDivElement>(null);
  const outlineRef = useRef<HTMLDivElement>(null);
  const filledRef = useRef<HTMLDivElement>(null);
  const fdLetraRefs = useRef<(SVGTSpanElement | null)[]>([]);
  const wordLetraRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const rafRef = useRef<number>(0);
  const inicioRef = useRef(0);
  const elapsedRef = useRef(0);
  const pausadoRef = useRef(false);
  const largoRef = useRef(0);
  const terminarRef = useRef<() => void>(() => {});
  const tickRef = useRef<(now: number) => void>(() => {});

  useEffect(() => {
    setListo(true);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducido(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    terminarRef.current = () => setOculto(true);
  }, []);

  useEffect(() => {
    if (!listo) return;

    const letrasListas = (opacidad: string, y: string) => {
      fdLetraRefs.current.forEach((el) => {
        if (el) {
          el.style.opacity = opacidad;
          el.style.transform = `translateY(${y})`;
        }
      });
      wordLetraRefs.current.forEach((el) => {
        if (el) {
          el.style.opacity = opacidad;
          el.style.transform = `translateY(${y})`;
        }
      });
    };

    if (reducido) {
      // Movimiento reducido: logo completo ya relleno, sin bucle, sin controles.
      if (filledRef.current) filledRef.current.style.opacity = "1";
      if (outlineRef.current) outlineRef.current.style.opacity = "0";
      letrasListas("1", "0px");
      const t = window.setTimeout(() => terminarRef.current(), 700);
      return () => window.clearTimeout(t);
    }

    if (ringRef.current) largoRef.current = ringRef.current.getTotalLength();

    const aplicar = (t: number) => {
      const ring = ringRef.current;
      const outline = outlineRef.current;
      const filled = filledRef.current;
      const grupo = grupoRef.current;
      if (!ring || !outline || !filled || !grupo) return;

      const largo = largoRef.current;
      const progresoDibujo = ease(Math.min(1, t / DRAW_MS));
      ring.style.strokeDasharray = `${largo}`;
      ring.style.strokeDashoffset = `${largo * (1 - progresoDibujo)}`;

      const progresoFade =
        t <= CROSSFADE_START ? 0 : ease(Math.min(1, (t - CROSSFADE_START) / CROSSFADE_MS));
      outline.style.opacity = `${1 - progresoFade}`;
      filled.style.opacity = `${progresoFade}`;

      // "FD" y el wordmark aparecen letra por letra desde el negro, en cascada,
      // a partir del arranque del crossfade — no con el fade plano del grupo.
      fdLetraRefs.current.forEach((el, i) => {
        if (!el) return;
        const inicioLetra = CROSSFADE_START + i * FD_STAGGER_MS;
        const p = ease(clamp01((t - inicioLetra) / FD_LETRA_MS));
        el.style.opacity = `${p}`;
        el.style.transform = `translateY(${(1 - p) * 10}px)`;
      });
      wordLetraRefs.current.forEach((el, i) => {
        if (!el) return;
        const inicioLetra = CROSSFADE_START + WORD_START_OFFSET + i * WORD_STAGGER_MS;
        const p = ease(clamp01((t - inicioLetra) / WORD_LETRA_MS));
        el.style.opacity = `${p}`;
        el.style.transform = `translateY(${(1 - p) * 6}px)`;
      });

      grupo.style.opacity =
        t >= FADEOUT_START ? `${1 - ease(Math.min(1, (t - FADEOUT_START) / FADEOUT_MS))}` : "1";
    };

    const tick = (now: number) => {
      if (pausadoRef.current) return;
      if (!inicioRef.current) inicioRef.current = now - elapsedRef.current;
      const t = now - inicioRef.current;
      elapsedRef.current = t;
      aplicar(t);
      if (t >= TOTAL_MS) {
        terminarRef.current();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    tickRef.current = tick;

    const onVisibility = () => {
      if (document.hidden) {
        pausadoRef.current = true;
        cancelAnimationFrame(rafRef.current);
      } else if (!pausado) {
        pausadoRef.current = false;
        inicioRef.current = 0;
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafRef.current);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo, reducido]);

  const alternarPausa = () => {
    const next = !pausado;
    setPausado(next);
    pausadoRef.current = next;
    cancelAnimationFrame(rafRef.current);
    if (!next) {
      inicioRef.current = 0;
      rafRef.current = requestAnimationFrame(tickRef.current);
    }
  };

  const repetir = () => {
    cancelAnimationFrame(rafRef.current);
    elapsedRef.current = 0;
    inicioRef.current = 0;
    pausadoRef.current = false;
    setPausado(false);
    setOculto(false);
    if (!reducido) rafRef.current = requestAnimationFrame(tickRef.current);
  };

  if (oculto) return null;

  return (
    <div
      role="img"
      aria-label="Fragancias Deluxe"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-background"
    >
      <div ref={grupoRef} className="relative flex flex-col items-center">
        <div className="relative h-28 w-28 sm:h-36 sm:w-36">
          <div ref={outlineRef} className="absolute inset-0">
            <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
              <circle
                ref={ringRef}
                cx="100"
                cy="100"
                r="86"
                fill="none"
                stroke="var(--gold, #B08968)"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div ref={filledRef} className="absolute inset-0 opacity-0">
            <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
              <circle cx="100" cy="100" r="86" fill="none" stroke="var(--gold, #B08968)" strokeWidth="4" />
              <text
                x="100"
                y="118"
                textAnchor="middle"
                style={{ fontFamily: "var(--font-serif-display)", fontWeight: 700 }}
                fontSize="64"
                fill="var(--foreground, #F2EFEA)"
              >
                {LETRAS_FD.map((letra, i) => (
                  <tspan
                    key={letra}
                    ref={(el) => {
                      fdLetraRefs.current[i] = el;
                    }}
                    style={{ opacity: 0 }}
                  >
                    {letra}
                  </tspan>
                ))}
              </text>
            </svg>
          </div>
        </div>
        <p
          aria-hidden="true"
          className="label-caps mt-5 flex text-center text-[0.68rem] tracking-[0.3em] text-gold-bright"
        >
          {WORDMARK.map((letra, i) => (
            <span
              key={i}
              ref={(el) => {
                wordLetraRefs.current[i] = el;
              }}
              style={{ opacity: 0, display: "inline-block" }}
            >
              {letra === " " ? " " : letra}
            </span>
          ))}
        </p>
      </div>

      {!reducido && (
        <div className="absolute right-5 bottom-5 flex gap-2">
          <button
            type="button"
            onClick={alternarPausa}
            aria-label={pausado ? "Reanudar animación" : "Pausar animación"}
            className="rounded-full border border-border px-3 py-1.5 text-[0.65rem] tracking-wide text-muted-foreground transition-colors hover:border-gold hover:text-gold-bright focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
          >
            {pausado ? "Reanudar" : "Pausar"}
          </button>
          <button
            type="button"
            onClick={repetir}
            aria-label="Repetir animación"
            className="rounded-full border border-border px-3 py-1.5 text-[0.65rem] tracking-wide text-muted-foreground transition-colors hover:border-gold hover:text-gold-bright focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
          >
            Repetir
          </button>
        </div>
      )}
    </div>
  );
}
