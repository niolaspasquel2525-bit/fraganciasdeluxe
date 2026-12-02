import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import {
  type LucideIcon,
  FlaskConical,
  House,
  Info,
  MapPin,
  Menu,
  MessageSquareQuote,
  Search,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { IconoWhatsApp } from "./IconoWhatsApp";
import { PromoTicker } from "./PromoTicker";
import { waLink } from "@/lib/fraganciasdeluxe";
import { useCart } from "@/contexts/CartContext";
import { useModal } from "@/contexts/ModalContext";

type Enlace = { href: string; label: string; route?: boolean };

/** Accesos principales; "Inicio" es el logo y "Ubicación" está dentro de Contacto. */
const NAV: Enlace[] = [
  { href: "/catalogo", label: "Catálogo", route: true },
  { href: "/catalogo?orden=recientes", label: "Novedades" },
  { href: "/conocenos", label: "Conócenos", route: true },
  { href: "/#resenas", label: "Reseñas" },
  { href: "/#contacto", label: "Contacto" },
];

/** Menú lateral del celular: una lista vertical con icono por sección. */
const MENU_LATERAL: (Enlace & { Icono: LucideIcon })[] = [
  { href: "/", label: "Inicio", route: true, Icono: House },
  { href: "/catalogo", label: "Catálogo", route: true, Icono: FlaskConical },
  { href: "/catalogo?orden=recientes", label: "Novedades", Icono: Sparkles },
  { href: "/conocenos", label: "Conócenos", route: true, Icono: Info },
  { href: "/#contacto", label: "Contacto", Icono: MapPin },
  { href: "/#resenas", label: "Reseñas", Icono: MessageSquareQuote },
];

const ENLACE =
  "label-caps text-[0.68rem] text-muted-foreground transition-colors hover:text-gold-bright";
const ENLACE_ACTIVO = "!text-gold-bright";

function EnlaceNav({ l }: { l: Enlace }) {
  return l.route ? (
    <Link to={l.href} className={ENLACE} activeProps={{ className: `${ENLACE} ${ENLACE_ACTIVO}` }}>
      {l.label}
    </Link>
  ) : (
    <a href={l.href} className={ENLACE}>
      {l.label}
    </a>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const { cantidadTotal } = useCart();
  const { abrir } = useModal();
  const mascotaRef = useRef<HTMLVideoElement>(null);

  // La mascota no anima si la persona pidió movimiento reducido.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      mascotaRef.current?.pause();
    }
  }, []);

  // El menú lateral se cierra con Escape y bloquea el desplazamiento de la página mientras está abierto.
  useEffect(() => {
    if (!open) return;
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", alTeclear);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", alTeclear);
      document.body.style.overflow = antes;
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <PromoTicker />
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
        {/* Izquierda: botón de menú (celular) + wordmark. */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            className="flex h-9 w-9 shrink-0 items-center justify-center text-foreground transition-colors hover:text-gold-bright lg:hidden"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link
            to="/"
            aria-label="Fragancias Deluxe — inicio"
            className="flex min-w-0 items-center gap-2.5"
          >
            <span className="display-italic shrink-0 text-2xl text-gold-bright">FD</span>
            <span className="label-caps hidden truncate text-[0.62rem] text-foreground sm:inline">
              Fragancias Deluxe
            </span>
          </Link>
        </div>

        {/* Centro: navegación (computador). */}
        <nav className="hidden items-center gap-6 lg:flex xl:gap-8" aria-label="Principal">
          {NAV.map((l) => (
            <EnlaceNav key={l.href} l={l} />
          ))}
        </nav>

        {/* Derecha: mascota, búsqueda y carrito, sin chrome de botón circular. */}
        <div className="flex shrink-0 items-center gap-4">
          <video
            ref={mascotaRef}
            aria-hidden="true"
            className="hidden h-8 w-8 object-contain sm:block"
            src="/mascota/fd-saludo.webm"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
          />
          <Link
            to="/catalogo"
            search={{}}
            aria-label="Buscar perfumes"
            className="hidden text-foreground transition-colors hover:text-gold-bright sm:flex"
          >
            <Search className="h-5 w-5" />
          </Link>
          <button
            type="button"
            data-carrito-fab
            onClick={() => abrir("carrito")}
            aria-label={`Ver carrito${cantidadTotal > 0 ? `, ${cantidadTotal} artículos` : ""}`}
            className="relative flex items-center text-foreground transition-colors hover:text-gold-bright"
          >
            <ShoppingBag className="h-5 w-5" />
            {cantidadTotal > 0 && (
              <span className="absolute -top-2 -right-2 flex h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-full bg-gold px-1 text-[0.625rem] font-semibold tabular-nums text-background">
                {cantidadTotal}
              </span>
            )}
          </button>
        </div>
      </div>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-[90] lg:hidden">
            <button
              type="button"
              aria-label="Cerrar menú"
              onClick={() => setOpen(false)}
              className="absolute inset-0 animate-in bg-foreground/45 duration-300 fade-in"
            />
            <nav
              aria-label="Menú principal"
              className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs animate-in flex-col bg-background shadow-2xl duration-300 slide-in-from-left"
            >
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <span className="display-italic text-xl text-gold-bright">FD</span>
                <button
                  type="button"
                  aria-label="Cerrar menú"
                  onClick={() => setOpen(false)}
                  className="flex h-9 w-9 items-center justify-center text-foreground transition-colors hover:text-gold-bright"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ul className="flex flex-1 flex-col overflow-y-auto px-5 py-2">
                {MENU_LATERAL.map(({ href, label, route, Icono }, i) => {
                  const clase =
                    "flex w-full items-center gap-4 py-3.5 text-base text-foreground transition-colors hover:text-gold-bright";
                  return (
                    <li
                      key={href}
                      onClick={() => setOpen(false)}
                      className={i > 0 ? "border-t border-border/70" : ""}
                    >
                      {route ? (
                        <Link to={href} className={clase}>
                          <Icono aria-hidden="true" className="h-5 w-5 shrink-0 text-gold" />
                          {label}
                        </Link>
                      ) : (
                        <a href={href} className={clase}>
                          <Icono aria-hidden="true" className="h-5 w-5 shrink-0 text-gold" />
                          {label}
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div className="border-t border-border p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
                <a
                  href={waLink(
                    "Hola Fragancias Deluxe, quisiera más información sobre sus perfumes.",
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-3 rounded-full bg-[#25D366] px-5 py-3.5 text-base font-semibold text-white transition-colors hover:bg-[#1ebe5b]"
                >
                  <IconoWhatsApp className="h-5 w-5" />
                  Escríbenos por WhatsApp
                </a>
              </div>
            </nav>
          </div>,
          document.body,
        )}
    </header>
  );
}
