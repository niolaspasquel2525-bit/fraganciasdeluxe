import { createFileRoute } from "@tanstack/react-router";
import { list, put } from "@vercel/blob";

/** Cotizaciones de productos que no están en el catálogo ("bajo pedido"). */
type Cotizacion = {
  id: string;
  creado: string;
  nombre: string;
  contacto: string;
  item: string;
  notas: string;
  estado: "Nuevo" | "Respondido" | "Cerrado";
};

const MAX = 500;

function json(data: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...extra },
  });
}

function esAdmin(request: Request) {
  const esperado = process.env["ADMIN_PASSWORD"];
  const recibido = request.headers.get("x-admin-password");
  return Boolean(esperado) && recibido === esperado;
}

async function listarCotizaciones(): Promise<Cotizacion[]> {
  const { blobs } = await list({ prefix: "cotizaciones/", limit: MAX });
  const filas = await Promise.all(
    blobs.map(async (b) => {
      try {
        const r = await fetch(b.url, { cache: "no-store" });
        if (!r.ok) return null;
        return (await r.json()) as Cotizacion;
      } catch {
        return null;
      }
    }),
  );
  return filas
    .filter((f): f is Cotizacion => f !== null)
    .sort((a, b) => b.creado.localeCompare(a.creado));
}

export const Route = createFileRoute("/api/cotizaciones")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!esAdmin(request)) return json({ error: "Contraseña incorrecta" }, 401);
        if (!process.env["BLOB_READ_WRITE_TOKEN"]) return json({ cotizaciones: [] });
        try {
          return json({ cotizaciones: await listarCotizaciones() });
        } catch (e) {
          console.error("[api/cotizaciones] GET", e);
          return json({ cotizaciones: [] });
        }
      },

      POST: async ({ request }) => {
        if (!process.env["BLOB_READ_WRITE_TOKEN"]) {
          return json({ error: "No disponible por el momento" }, 503);
        }
        try {
          const body = (await request.json()) as {
            nombre?: string;
            contacto?: string;
            item?: string;
            notas?: string;
          };
          const nombre = String(body.nombre ?? "").trim();
          const contacto = String(body.contacto ?? "").trim();
          const item = String(body.item ?? "").trim();
          if (!nombre || !contacto || !item) {
            return json({ error: "Faltan datos" }, 400);
          }
          const cotizacion: Cotizacion = {
            id: crypto.randomUUID(),
            creado: new Date().toISOString(),
            nombre,
            contacto,
            item,
            notas: String(body.notas ?? "").trim(),
            estado: "Nuevo",
          };
          await put(`cotizaciones/${cotizacion.id}.json`, JSON.stringify(cotizacion), {
            access: "public",
            contentType: "application/json",
            addRandomSuffix: false,
            cacheControlMaxAge: 0,
          });
          return json({ ok: true });
        } catch (e) {
          console.error("[api/cotizaciones] POST", e);
          return json({ error: "No se pudo enviar" }, 500);
        }
      },

      PATCH: async ({ request }) => {
        if (!esAdmin(request)) return json({ error: "Contraseña incorrecta" }, 401);
        try {
          const { id, estado } = (await request.json()) as { id?: string; estado?: string };
          const estadosValidos = ["Nuevo", "Respondido", "Cerrado"];
          if (!id || !estadosValidos.includes(estado ?? "")) {
            return json({ error: "Datos inválidos" }, 400);
          }
          const todas = await listarCotizaciones();
          const actual = todas.find((c) => c.id === id);
          if (!actual) return json({ error: "No existe" }, 404);
          const actualizada: Cotizacion = { ...actual, estado: estado as Cotizacion["estado"] };
          await put(`cotizaciones/${id}.json`, JSON.stringify(actualizada), {
            access: "public",
            contentType: "application/json",
            addRandomSuffix: false,
            allowOverwrite: true,
            cacheControlMaxAge: 0,
          });
          return json({ ok: true });
        } catch (e) {
          console.error("[api/cotizaciones] PATCH", e);
          return json({ error: "No se pudo actualizar" }, 500);
        }
      },
    },
  },
});
