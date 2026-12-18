import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { desde3ml, dinero, usePreciosHome } from "@/lib/precios-home";
import type { TABS_CATALOGO } from "@/lib/fraganciasdeluxe";

type Categoria = (typeof TABS_CATALOGO)[number];

type Slide = {
  clave: string;
  eyebrow: string;
  titulo: string;
  texto: string;
  imagen: string;
  categoria: Categoria | null;
  cta: string;
  /** Categoría usada para calcular el precio "desde". */
  precioDe?: string;
  /** Imagen horizontal (3:2) en lugar del banner vertical. */
  ancha?: boolean;
  /** Segundo botón; por defecto lleva a "Conócenos". */
  secundario?: { texto: string; to: "/conocenos" };
};

const SLIDES: Slide[] = [
  {
    clave: "bienvenida",
    eyebrow: "Perfumería 100% original en Ecuador",
    titulo: "Descubre tu esencia",
    texto: "Perfumes árabes y de diseñador, 100% originales, en frasco sellado.",
    imagen: "/portada/bienvenida.webp",
    categoria: null,
    cta: "Ver catálogo",
    ancha: true,
    secundario: { texto: "Conócenos", to: "/conocenos" },
  },
  {
    clave: "arabes",
    eyebrow: "Árabes",
    titulo: "Intensos, duraderos y con carácter",
    texto: "Lattafa, Armaf y más. Las fragancias árabes que todos están pidiendo, con oud y ámbar.",
    imagen: "/categorias/banner-arabes-3.webp",
    categoria: "Árabes",
    cta: "Ver árabes",
    precioDe: "Árabes",
  },
  {
    clave: "disenador",
    eyebrow: "Diseñador",
    titulo: "Marcas que han marcado la historia",
    texto: "Valentino, Giorgio Armani, Paco Rabanne y más, clásicos originales en su frasco sellado.",
    imagen: "/categorias/banner-disenador-2.webp",
    categoria: "Diseñador",
    cta: "Ver diseñador",
    precioDe: "Diseñador",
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
  const { data: filas } = usePreciosHome();
  const [activo, setActivo] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [reducido, setReducido] = useState(false);
  const toqueX = useRef<number | null>(null);

  useEffect(() => {
    setReducido(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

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

      <div className="grid [&>*]:col-start-1 [&>*]:row-start-1">
        {SLIDES.map((s, i) => {
          const visible = i === activo;
          const precio = desde3ml(filas, s.precioDe);
          return (
            <div
              key={s.clave}
              role="group"
              aria-roledescription="diapositiva"
              aria-label={`${i + 1} de ${SLIDES.length}`}
              aria-hidden={!visible}
              inert={!visible}
              className={`mx-auto grid w-full max-w-6xl items-center gap-4 px-5 pt-10 pb-10 transition-opacity duration-700 sm:px-8 sm:pt-12 sm:pb-12 lg:grid-cols-2 lg:gap-12 lg:pt-14 lg:pb-14 ${
                visible ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            >
              <div className="relative order-1 mx-auto aspect-[4/3] w-full max-w-xl overflow-hidden rounded-2xl border border-border lg:order-2 lg:max-w-none">
                <img
                  src={s.imagen}
                  alt=""
                  loading={i === 0 ? "eager" : "lazy"}
                  decoding="async"
                  className={`absolute inset-0 h-full w-full object-cover ${s.ancha ? "object-[65%_center]" : "object-[center_42%]"}`}
                />
              </div>

              <div className="order-2 text-center lg:order-1 lg:text-left">
                <div className="flex items-center justify-center gap-2.5 lg:justify-start">
                  <span className="hidden h-px w-10 bg-gold lg:block" aria-hidden="true" />
                  <span className="label-caps text-gold">{s.eyebrow}</span>
                </div>
                <Titulo
                  como={i === 0 ? "h1" : "h2"}
                  className="display-italic mt-4 text-[1.9rem] leading-[1.08] text-foreground sm:text-4xl lg:text-5xl"
                >
                  {s.titulo}
                </Titulo>
                <p className="mx-auto mt-3 max-w-md text-[0.95rem] leading-relaxed text-muted-foreground sm:text-base lg:mx-0">
                  {s.texto}
                </p>
                {precio !== null && !s.ancha && (
                  <p className="mt-2 text-sm text-foreground">
                    Decants de 3 ml <span className="text-gold-bright">desde {dinero(precio)}</span>
                  </p>
                )}
                <div className="mt-5 flex flex-col items-center gap-2.5 sm:flex-row sm:justify-center lg:justify-start">
                  {s.categoria ? (
                    <Link
                      to="/catalogo"
                      search={{ categoria: s.categoria }}
                      className="label-caps w-full rounded-full border border-gold bg-gold px-8 py-3 text-background transition-all hover:border-gold-bright hover:bg-gold-bright active:scale-[0.97] sm:w-auto"
                    >
                      {s.cta}
                    </Link>
                  ) : (
                    <a
                      href="#catalogo"
                      className="label-caps w-full rounded-full border border-gold bg-gold px-8 py-3 text-background transition-all hover:border-gold-bright hover:bg-gold-bright active:scale-[0.97] sm:w-auto"
                    >
                      {s.cta}
                    </a>
                  )}
                  <Link
                    to={s.secundario?.to ?? "/conocenos"}
                    className="label-caps w-full rounded-full border border-border px-8 py-3 text-foreground transition-colors hover:border-gold hover:text-gold-bright sm:w-auto"
                  >
                    {s.secundario?.texto ?? "Conócenos"}
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="pointer-events-none relative z-10 -mt-2 flex items-center justify-center gap-2 pb-4 sm:-mt-4">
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
