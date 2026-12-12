import { useEffect, useReducer } from "react";
import { PERFUMES, SUBCATEGORIAS } from "@/lib/perfumes-data";
import type { Perfume, Subcategoria } from "@/lib/fraganciasdeluxe";
import { CATEGORIAS } from "@/lib/categorias-data";
import type { CatalogoCategoria } from "@/lib/apariencia";
import { reemplazarCodigos, type CodigoPromo } from "@/lib/codigos";
import { reemplazarCamposPedido, type CampoPedido } from "@/lib/campos-pedido";

const EVENTO = "catalogo-actualizado";

function mutarArray<T>(arr: T[], nuevos: T[]) {
  arr.length = 0;
  arr.push(...nuevos);
}

/** Trae el catálogo editado desde /admin y lo aplica sobre los arrays sembrados. */
export async function cargarCatalogoRemoto() {
  try {
    const r = await fetch("/api/catalogo", { cache: "no-store" });
    if (!r.ok) return;
    const data = await r.json();
    if (Array.isArray(data.productos)) mutarArray(PERFUMES, data.productos as Perfume[]);
    if (Array.isArray(data.categorias)) mutarArray(CATEGORIAS, data.categorias as CatalogoCategoria[]);
    if (Array.isArray(data.subcategorias)) mutarArray(SUBCATEGORIAS, data.subcategorias as Subcategoria[]);
    if (Array.isArray(data.codigos)) reemplazarCodigos(data.codigos as CodigoPromo[]);
    if (Array.isArray(data.campos_pedido)) reemplazarCamposPedido(data.campos_pedido as CampoPedido[]);
    window.dispatchEvent(new Event(EVENTO));
  } catch {
    // silencioso: el sitio sigue mostrando el catálogo sembrado
  }
}

/** Fuerza un re-render cuando cargarCatalogoRemoto() termina de aplicar los datos. */
export function useCatalogoActualizado() {
  const [, forzar] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    window.addEventListener(EVENTO, forzar);
    return () => window.removeEventListener(EVENTO, forzar);
  }, []);
}
