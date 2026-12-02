import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { TABS_CATALOGO } from "@/lib/fraganciasdeluxe";

type Categoria = (typeof TABS_CATALOGO)[number];

type Slide = {
  clave: string;
  eyebrow: string;
  titulo: string;
  texto: string;
  categoria: Categoria | null;
  cta: string;
  /** Segundo botón; por defecto lleva a "Conócenos". */
  secundario?: { texto: string; to: "/conocenos" };
};

const SLIDES: Slide[] = [
  {
    clave: "bienvenida",
    eyebrow: "Perfumería 100% original en Ecuador",
    titulo: "Descubre tu esencia",
    texto: "Perfumes árabes y de diseñador, 100% originales, en frasco sellado.",
    categoria: null,
    cta: "Ver catálogo",
    secundario: { texto: "Conócenos", to: "/conocenos" },
  },
  {
    clave: "arabes",
    eyebrow: "Árabes",
    titulo: "Intensos, duraderos y con carácter",
    texto: "Lattafa, Armaf y más. Las fragancias árabes que todos están pidiendo, con oud y ámbar.",
    categoria: "Árabes",
    cta: "Ver árabes",
  },
  {
    clave: "disenador",
    eyebrow: "Diseñador",
    titulo: "Marcas que han marcado la historia",
    texto: "Valentino, Giorgio Armani, Paco Rabanne y más, clásicos originales en su frasco sellado.",
    categoria: "Diseñador",
    cta: "Ver diseñador",
  },
];

const INTERVALO_MS = 4500;
/** Tiempo sin interacción antes de que el carrusel vuelva a avanzar solo. */
const PAUSA_MS = 20_000;

function Titulo({
  como: Tag,
  className,
  children,
}: {
  como: "h1" | "h2";
  className: string;
  children: React.ReactNode;
}) {
  return <Tag className={className}>{children}</Tag>;
}

export function Hero() {
  const [activo, setActivo] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [reducido, setReducido] = useState(false);
  const toqueX = useRef<number | null>(null);
  const mascotaRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setReducido(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // El saludo de la mascota arranca justo cuando se desvanece el splash de apertura.
  useEffect(() => {
    if (reducido) return;
    const t = window.setTimeout(() => {
      mascotaRef.current?.play().catch(() => {});
    }, 3600);
    return () => window.clearTimeout(t);
  }, [reducido]);

  // Cuando la persona interactúa (toca, desliza, usa flechas o puntos, pasa el cursor), el carrusel
  // se queda donde está y solo vuelve al automático tras PAUSA_MS sin interacción.
  const hastaRef = useRef(0);
  const cambioRef = useRef(0);

  const interactuar = useCallback(() => {
    hastaRef.current = Date.now() + PAUSA_MS;
  }, []);

  const ir = useCallback(
    (i: number) => {
      setActivo((i + SLIDES.length) % SLIDES.length);
      cambioRef.current = Date.now();
      interactuar();
    },
    [interactuar],
  );

  useEffect(() => {
    if (reducido) return;
    cambioRef.current = Date.now();
    const t = window.setInterval(() => {
      const ahora = Date.now();
      if (pausa) hastaRef.current = ahora + PAUSA_MS;
      if (ahora < hastaRef.current || ahora - cambioRef.current < INTERVALO_MS) return;
      cambioRef.current = ahora;
      setActivo((a) => (a + 1) % SLIDES.length);
    }, 250);
    return () => window.clearInterval(t);
  }, [pausa, reducido]);

  return (
    <section
      id="inicio"
      aria-roledescription="carrusel"
      aria-label="Destacados"
      className="relative overflow-hidden border-b border-border"
      onPointerEnter={(e) => e.pointerType === "mouse" && setPausa(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setPausa(false)}
      onTouchStart={(e) => {
        interactuar();
        toqueX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (toqueX.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? toqueX.current) - toqueX.current;
        toqueX.current = null;
        if (Math.abs(dx) > 50) ir(activo + (dx < 0 ? 1 : -1));
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-full bg-[radial-gradient(ellipse_70%_60%_at_50%_0%,rgba(176,137,104,0.08),transparent_65%)]"
      />

      {/* Mascota FD que saluda al entrar: aprovecha el margen vacío a la
          derecha del contenido centrado, en vez de dejarlo vacío. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-[5%] z-0 hidden -translate-y-1/2 select-none xl:right-[9%] lg:block"
      >
        <video
          ref={mascotaRef}
          className="h-24 w-24 rounded-2xl border border-gold/30 bg-[#F2EFEA] object-cover shadow-[0_18px_40px_-16px_rgba(0,0,0,0.6)] xl:h-32 xl:w-32"
          src="/mascota/fd-saludo.mp4"
          muted
          playsInline
          preload="auto"
        />
      </div>

      <div className="grid [&>*]:col-start-1 [&>*]:row-start-1">
        {SLIDES.map((s, i) => {
          const visible = i === activo;
          return (
            <div
              key={s.clave}
              role="group"
              aria-roledescription="diapositiva"
              aria-label={`${i + 1} de ${SLIDES.length}`}
              aria-hidden={!visible}
              inert={!visible}
              className={`mx-auto flex w-full max-w-2xl flex-col items-center px-5 pt-16 pb-16 text-center transition-opacity duration-700 sm:px-8 sm:pt-20 sm:pb-20 ${
                visible ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="h-1 w-1 rounded-full bg-gold" aria-hidden="true" />
                <span className="label-caps text-gold">{s.eyebrow}</span>
                <span className="h-1 w-1 rounded-full bg-gold" aria-hidden="true" />
              </div>
              <Titulo
                como={i === 0 ? "h1" : "h2"}
                className="display-italic mt-5 text-[2.1rem] leading-[1.08] text-foreground sm:text-5xl lg:text-6xl"
              >
                {s.titulo}
              </Titulo>
              <p className="mx-auto mt-4 max-w-md text-[0.95rem] leading-relaxed text-muted-foreground sm:text-base">
                {s.texto}
              </p>
              <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row">
                {s.categoria ? (
                  <Link
                    to="/catalogo"
                    search={{ categoria: s.categoria }}
                    className="label-caps w-full rounded-full border border-gold bg-gold px-9 py-3.5 text-background transition-colors hover:border-gold-bright hover:bg-gold-bright sm:w-auto"
                  >
                    {s.cta}
                  </Link>
                ) : (
                  <a
                    href="#catalogo"
                    className="label-caps w-full rounded-full border border-gold bg-gold px-9 py-3.5 text-background transition-colors hover:border-gold-bright hover:bg-gold-bright sm:w-auto"
                  >
                    {s.cta}
                  </a>
                )}
                <Link
                  to={s.secundario?.to ?? "/conocenos"}
                  className="label-caps w-full rounded-full border border-border px-9 py-3.5 text-foreground transition-colors hover:border-gold hover:text-gold-bright sm:w-auto"
                >
                  {s.secundario?.texto ?? "Conócenos"}
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      <div className="pointer-events-none relative z-10 -mt-2 flex items-center justify-center gap-2 pb-6 sm:-mt-4">
        <button
          type="button"
          onClick={() => ir(activo - 1)}
          aria-label="Anterior"
          className="pointer-events-auto hidden h-9 w-9 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:border-gold hover:text-gold-bright sm:flex"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {SLIDES.map((s, i) => (
          <button
            key={s.clave}
            type="button"
            onClick={() => ir(i)}
            aria-label={`Ir a ${s.eyebrow}`}
            aria-current={i === activo}
            className="pointer-events-auto flex h-8 items-center px-1"
          >
            <span
              className={`block h-[3px] rounded-full transition-all duration-500 ${
                i === activo ? "w-8 bg-gold" : "w-4 bg-foreground/25"
              }`}
            />
          </button>
        ))}
        <button
          type="button"
          onClick={() => ir(activo + 1)}
          aria-label="Siguiente"
          className="pointer-events-auto hidden h-9 w-9 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:border-gold hover:text-gold-bright sm:flex"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Franja propia y exclusiva para el wordmark decorativo: nunca comparte
          espacio con el contenido de arriba, así nunca se le superpone. */}
      <div aria-hidden="true" className="relative z-0 h-16 overflow-hidden select-none sm:h-24 lg:h-32">
        <span
          className="display-italic absolute inset-0 block text-center text-[3.5rem] leading-none font-bold whitespace-nowrap text-gold sm:text-[5.5rem] lg:text-[8rem]"
          style={{
            opacity: 0.08,
            WebkitMaskImage: "linear-gradient(to bottom, black 0%, black 40%, transparent 90%)",
            maskImage: "linear-gradient(to bottom, black 0%, black 40%, transparent 90%)",
          }}
        >
          DELUXE
        </span>
        <span
          className="promo-shimmer-text display-italic absolute inset-0 block text-center text-[3.5rem] leading-none font-bold whitespace-nowrap sm:text-[5.5rem] lg:text-[8rem]"
          style={{
            opacity: 0.45,
            WebkitMaskImage: "linear-gradient(to bottom, black 0%, black 25%, transparent 55%)",
            maskImage: "linear-gradient(to bottom, black 0%, black 25%, transparent 55%)",
          }}
        >
          DELUXE
        </span>
      </div>
    </section>
  );
}
