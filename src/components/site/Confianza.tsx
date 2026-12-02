import { BadgeCheck, MessageCircle, Sparkles, Truck } from "lucide-react";
import { COBERTURA } from "@/lib/fraganciasdeluxe";

// Franja de confianza bajo la portada. Solo datos reales de la tienda.
const PUNTOS = [
  { icono: BadgeCheck, titulo: "100% originales", texto: "Árabes y de diseñador" },
  { icono: Truck, titulo: "Envíos a todo el país", texto: COBERTURA },
  { icono: Sparkles, titulo: "Frasco sellado", texto: "Nunca abierto, nunca tester" },
  {
    icono: MessageCircle,
    titulo: "Pedido por WhatsApp",
    texto: "Te confirmamos el total y el pago",
  },
] as const;

function Item({ icono: Icono, titulo, texto }: (typeof PUNTOS)[number]) {
  return (
    <span className="flex shrink-0 items-center gap-3 px-8">
      <Icono aria-hidden="true" className="h-5 w-5 shrink-0 text-gold" />
      <span className="flex flex-col leading-tight">
        <span className="label-caps text-[0.62rem] text-gold-bright">{titulo}</span>
        <span className="text-xs text-muted-foreground">{texto}</span>
      </span>
      <span className="ml-5 h-1 w-1 rounded-full bg-border" aria-hidden="true" />
    </span>
  );
}

export function Confianza() {
  return (
    <section aria-label="Por qué comprar con nosotros" className="border-b border-border">
      {/* Para lectores de pantalla: la lista real, una sola vez. */}
      <ul className="sr-only">
        {PUNTOS.map((p) => (
          <li key={p.titulo}>
            {p.titulo}: {p.texto}
          </li>
        ))}
      </ul>
      {/* Cinta visual: se desplaza sola hacia la izquierda en bucle. */}
      <div className="promo-marquee-wrap overflow-hidden py-5">
        <div className="promo-marquee flex w-max" aria-hidden="true">
          {PUNTOS.map((p) => (
            <Item key={`a-${p.titulo}`} {...p} />
          ))}
          {PUNTOS.map((p) => (
            <Item key={`b-${p.titulo}`} {...p} />
          ))}
          {PUNTOS.map((p) => (
            <Item key={`c-${p.titulo}`} {...p} />
          ))}
          {PUNTOS.map((p) => (
            <Item key={`d-${p.titulo}`} {...p} />
          ))}
        </div>
      </div>
    </section>
  );
}
