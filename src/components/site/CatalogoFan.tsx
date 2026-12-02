import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { CONFIG_SITIO_DEFAULT } from "@/lib/apariencia";
import { Ornament } from "./Ornament";

/**
 * Abanico de 4 accesos destacados con física de resorte: al pasar el
 * mouse/tocar una de las 4 zonas, esa tarjeta se endereza y agranda; las
 * demás se deslizan a un lado. Reemplaza la grilla plana de accesos al
 * catálogo como la pieza de identidad propia de Fragancias Deluxe.
 */

type Tarjeta = {
  numero: string;
  titulo: string;
  subtitulo: string;
  imagen: string;
  fondo: string;
  texto: "oscuro" | "claro";
  to: "/" | "/catalogo";
  search?: Record<string, string>;
  hash?: string;
};

const TARJETAS: Tarjeta[] = [
  {
    numero: "01",
    titulo: "Árabes",
    subtitulo: "Lattafa, Armaf, Afnan",
    imagen: "/categorias-fan/arabes.jpg",
    fondo: "#B08968",
    texto: "oscuro",
    to: "/catalogo",
    search: { categoria: "Árabes" },
  },
  {
    numero: "02",
    titulo: "Diseñador",
    subtitulo: "Valentino, Armani, Rabanne",
    imagen: "/categorias-fan/disenador.jpg",
    fondo: "#F2EFEA",
    texto: "oscuro",
    to: "/catalogo",
    search: { categoria: "Diseñador" },
  },
  {
    numero: "03",
    titulo: "Más vendidos",
    subtitulo: "Los favoritos",
    imagen: "/categorias-fan/mas-vendidos.jpg",
    fondo: "#17140F",
    texto: "claro",
    to: "/",
    hash: "mas-vendidos",
  },
  {
    numero: "04",
    titulo: "Nuevos",
    subtitulo: "Recién llegados",
    imagen: "/categorias-fan/nuevos.jpg",
    fondo: "#D4B896",
    texto: "oscuro",
    to: "/catalogo",
    search: { orden: "recientes" },
  },
];

const ROTACIONES_INICIALES = [-7, 4, -5, 7];
const STIFFNESS = 170;
const DAMPING = 15;

type Canal = { x: number; v: number; target: number };

function nuevoCanal(x: number): Canal {
  return { x, v: 0, target: x };
}

function integrar(c: Canal, dt: number) {
  const pasos = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / pasos;
  for (let i = 0; i < pasos; i++) {
    c.v += ((c.target - c.x) * STIFFNESS - c.v * DAMPING) * h;
    c.x += c.v * h;
  }
  if (Math.abs(c.v) < 0.01 && Math.abs(c.target - c.x) < 0.001) {
    c.x = c.target;
    c.v = 0;
  }
}

export function CatalogoFan() {
  const titulo = CONFIG_SITIO_DEFAULT.catalogo_titulo;
  const descripcion = CONFIG_SITIO_DEFAULT.catalogo_descripcion;

  const contenedorRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const innerRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [reducido, setReducido] = useState(false);
  const [activo, setActivo] = useState(-1);
  const activoRef = useRef(-1);

  const canales = useRef({
    rot: ROTACIONES_INICIALES.map(nuevoCanal),
    scale: TARJETAS.map(() => nuevoCanal(1)),
    ix: TARJETAS.map(() => nuevoCanal(0)),
  });

  const rafRef = useRef<number>(0);
  const prevRef = useRef<number>(0);
  const visibleRef = useRef(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducido(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const recalcularTargets = useCallback((a: number) => {
    const { rot, scale, ix } = canales.current;
    TARJETAS.forEach((_, i) => {
      const r = rot[i]!;
      const s = scale[i]!;
      const x = ix[i]!;
      if (i === a) {
        r.target = 0;
        s.target = 1.075;
        x.target = 0;
      } else {
        r.target = ROTACIONES_INICIALES[i] ?? 0;
        s.target = 1;
        x.target = a === -1 ? 0 : 45 / (i - a);
      }
    });
  }, []);

  const aplicarEstilos = useCallback(() => {
    const { rot, scale, ix } = canales.current;
    TARJETAS.forEach((_, i) => {
      const card = cardRefs.current[i];
      const inner = innerRefs.current[i];
      if (card) {
        card.style.transform = `rotate(${rot[i]!.x}deg) scale(${scale[i]!.x})`;
        card.style.zIndex = `${i === activoRef.current ? 20 : i + 1}`;
      }
      if (inner) inner.style.transform = `translateX(${ix[i]!.x}%)`;
    });
  }, []);

  useEffect(() => {
    if (reducido) {
      recalcularTargets(-1);
      TARJETAS.forEach((_, i) => {
        canales.current.rot[i]!.x = canales.current.rot[i]!.target;
        canales.current.scale[i]!.x = canales.current.scale[i]!.target;
        canales.current.ix[i]!.x = canales.current.ix[i]!.target;
      });
      aplicarEstilos();
      return;
    }

    const tick = (now: number) => {
      if (!prevRef.current) prevRef.current = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevRef.current) / 1000));
      prevRef.current = now;
      if (visibleRef.current && !document.hidden) {
        const { rot, scale, ix } = canales.current;
        TARJETAS.forEach((_, i) => {
          integrar(rot[i]!, dt);
          integrar(scale[i]!, dt);
          integrar(ix[i]!, dt);
        });
        aplicarEstilos();
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    const contenedor = contenedorRef.current;
    const io = contenedor
      ? new IntersectionObserver(([entry]) => {
          visibleRef.current = !!entry?.isIntersecting;
        })
      : null;
    if (io && contenedor) io.observe(contenedor);

    return () => {
      cancelAnimationFrame(rafRef.current);
      prevRef.current = 0;
      io?.disconnect();
    };
  }, [reducido, aplicarEstilos, recalcularTargets]);

  const seleccionar = (i: number) => {
    activoRef.current = i;
    setActivo(i);
    recalcularTargets(i);
    if (reducido) {
      TARJETAS.forEach((_, idx) => {
        canales.current.rot[idx]!.x = canales.current.rot[idx]!.target;
        canales.current.scale[idx]!.x = canales.current.scale[idx]!.target;
        canales.current.ix[idx]!.x = canales.current.ix[idx]!.target;
      });
      aplicarEstilos();
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = contenedorRef.current?.getBoundingClientRect();
    if (!rect) return;
    const rel = (e.clientX - rect.left) / rect.width;
    const i = Math.min(3, Math.max(0, Math.floor(rel * 4)));
    if (i !== activoRef.current) seleccionar(i);
  };

  const onPointerLeave = () => seleccionar(-1);

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      seleccionar(Math.min(TARJETAS.length - 1, i + 1));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      seleccionar(Math.max(0, i - 1));
    }
  };

  return (
    <section
      id="catalogo"
      className="relative overflow-hidden border-y border-border bg-background py-14 sm:py-20"
    >
      <Ornament />
      <h2 className="display-italic mt-7 text-center text-4xl text-foreground sm:text-5xl">
        {titulo}
      </h2>
      <p className="mx-auto mt-4 max-w-md text-center text-sm text-muted-foreground">
        {descripcion}
      </p>

      <div className="relative mt-10 sm:mt-14">
        {/* Wordmark gigante de fondo, igual de recurso que el "KICK" de la referencia. */}
        <span
          aria-hidden="true"
          className="display-italic pointer-events-none absolute bottom-[-0.12em] left-1/2 -z-0 w-full -translate-x-1/2 text-center text-[4.5rem] leading-none font-bold whitespace-nowrap text-gold/[0.07] select-none sm:text-[8rem] lg:text-[13rem]"
        >
          FRAGANCIAS
        </span>

        <div
          ref={contenedorRef}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          className="relative z-10 mx-auto h-[23rem] max-w-3xl px-5 sm:h-[27rem] sm:px-8"
        >
          {TARJETAS.map((t, i) => {
            const izquierda = 13 + (i * (87 - 13 - 29)) / (TARJETAS.length - 1);
            const esActiva = activo === i;
            return (
              <div
                key={t.titulo}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                className="absolute top-0 h-full w-[49%] sm:w-[29%]"
                style={{ left: `${izquierda}%`, transformOrigin: "center bottom" }}
              >
                <Link
                  to={t.to}
                  {...(t.search ? { search: t.search } : {})}
                  {...(t.hash ? { hash: t.hash } : {})}
                  onFocus={() => seleccionar(i)}
                  onBlur={() => activoRef.current === i && seleccionar(-1)}
                  onKeyDown={(e) => onKeyDown(e, i)}
                  aria-pressed={esActiva}
                  style={{ backgroundColor: t.fondo }}
                  className="group relative block h-full overflow-hidden rounded-2xl shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)] outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                  <div
                    ref={(el) => {
                      innerRefs.current[i] = el;
                    }}
                    className="flex h-full flex-col"
                  >
                    <div className="relative flex flex-1 items-center justify-center overflow-hidden p-6">
                      <img
                        src={t.imagen}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div
                      className={`flex items-center justify-between gap-2 px-4 py-3.5 ${
                        t.texto === "claro" ? "text-[#F2EFEA]" : "text-[#1A1613]"
                      }`}
                    >
                      <span>
                        <span className="label-caps block text-[0.6rem] opacity-60">
                          {t.numero} · {t.subtitulo}
                        </span>
                        <span className="display-italic block text-lg sm:text-xl">{t.titulo}</span>
                      </span>
                      <ArrowRight
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                      />
                    </div>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      <div className="relative z-10 mt-12 text-center">
        <Link
          to="/catalogo"
          className="label-caps inline-flex items-center gap-2 border border-gold px-7 py-3.5 text-gold transition-colors hover:bg-gold hover:text-background"
        >
          Ver catálogo completo
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
