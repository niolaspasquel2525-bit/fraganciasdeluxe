import { conBannerLocal, type CatalogoCategoria } from "@/lib/apariencia";

/**
 * Tarjetas de categoría del catálogo. Esta demo no tiene backend: reemplaza
 * la tabla `catalogo_categorias`. Fragancias Deluxe vende solo árabes y de
 * diseñador — sin nicho, testers, combos ni decants/sellados aparte.
 */
const BASE: { slug: string; orden: number; imagen_url: string | null }[] = [
  { slug: "Árabes", orden: 0, imagen_url: "/categorias/banner-arabes-3.webp" },
  { slug: "Diseñador", orden: 1, imagen_url: "/categorias/banner-disenador-2.webp" },
];

export const CATEGORIAS: CatalogoCategoria[] = BASE.map(({ slug, orden, imagen_url }) =>
  conBannerLocal({
    id: slug,
    slug,
    etiqueta: slug,
    icono: null,
    imagen_url,
    visible: true,
    orden,
  }),
);
