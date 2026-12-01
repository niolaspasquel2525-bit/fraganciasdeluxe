/**
 * Fragancias Deluxe vende solo frascos sellados, sin catálogo de decants: no hay
 * "decant gratis" ni envío incluido que ofrecer con la botella, así que este
 * perk (heredado del molde decant+sellados) no aplica y el componente no renderiza nada.
 */
export function PlusBotella(_props: { categoria?: string | undefined; compacto?: boolean }) {
  return null;
}
