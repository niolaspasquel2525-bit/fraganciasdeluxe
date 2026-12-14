import { createFileRoute } from "@tanstack/react-router";
import { del, list, put } from "@vercel/blob";

/**
 * Frascos abiertos para vender por ml (decants). Todo este endpoint es
 * privado: solo el dueño registra y descuenta mililitros desde /admin — el
 * carrito de la tienda no escribe acá.
 */
type Decant = {
  id: string;
  creado: string;
  perfumeId: string;
  marca: string;
  nombre: string;
  ml_totales: number;
  ml_restantes: number;
  agotado: boolean;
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

async function listarDecants(): Promise<Decant[]> {
  const { blobs } = await list({ prefix: "decants/", limit: MAX });
  const filas = await Promise.all(
    blobs.map(async (b) => {
      try {
        const r = await fetch(b.url, { cache: "no-store" });
        if (!r.ok) return null;
        return (await r.json()) as Decant;
      } catch {
        return null;
      }
    }),
  );
  return filas
    .filter((f): f is Decant => f !== null)
    .sort((a, b) => b.creado.localeCompare(a.creado));
}

export const Route = createFileRoute("/api/decants")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!esAdmin(request)) return json({ error: "Contraseña incorrecta" }, 401);
        if (!process.env["BLOB_READ_WRITE_TOKEN"]) return json({ decants: [] });
        try {
          return json({ decants: await listarDecants() });
        } catch (e) {
          console.error("[api/decants] GET", e);
          return json({ decants: [] });
        }
      },

      POST: async ({ request }) => {
        if (!esAdmin(request)) return json({ error: "Contraseña incorrecta" }, 401);
        if (!process.env["BLOB_READ_WRITE_TOKEN"]) {
          return json({ error: "Vercel Blob no está configurado" }, 503);
        }
        try {
          const body = (await request.json()) as {
            perfumeId?: string;
            marca?: string;
            nombre?: string;
            ml_totales?: number;
          };
          const marca = String(body.marca ?? "").trim();
          const nombre = String(body.nombre ?? "").trim();
          const mlTotales = Number(body.ml_totales);
          if (!marca || !nombre || !Number.isFinite(mlTotales) || mlTotales <= 0) {
            return json({ error: "Faltan datos" }, 400);
          }
          const decant: Decant = {
            id: crypto.randomUUID(),
            creado: new Date().toISOString(),
            perfumeId: String(body.perfumeId ?? ""),
            marca,
            nombre,
            ml_totales: mlTotales,
            ml_restantes: mlTotales,
            agotado: false,
          };
          await put(`decants/${decant.id}.json`, JSON.stringify(decant), {
            access: "public",
            contentType: "application/json",
            addRandomSuffix: false,
            cacheControlMaxAge: 0,
          });
          return json({ ok: true, id: decant.id });
        } catch (e) {
          console.error("[api/decants] POST", e);
          return json({ error: "No se pudo registrar" }, 500);
        }
      },

      PATCH: async ({ request }) => {
        if (!esAdmin(request)) return json({ error: "Contraseña incorrecta" }, 401);
        try {
          const { id, ml_restantes, agotado } = (await request.json()) as {
            id?: string;
            ml_restantes?: number;
            agotado?: boolean;
          };
          if (!id) return json({ error: "Datos inválidos" }, 400);
          const decants = await listarDecants();
          const actual = decants.find((d) => d.id === id);
          if (!actual) return json({ error: "No existe" }, 404);
          const actualizado: Decant = {
            ...actual,
            ml_restantes:
              typeof ml_restantes === "number" ? Math.max(0, ml_restantes) : actual.ml_restantes,
            agotado: typeof agotado === "boolean" ? agotado : actual.agotado,
          };
          if (actualizado.ml_restantes <= 0) actualizado.agotado = true;
          await put(`decants/${id}.json`, JSON.stringify(actualizado), {
            access: "public",
            contentType: "application/json",
            addRandomSuffix: false,
            allowOverwrite: true,
            cacheControlMaxAge: 0,
          });
          return json({ ok: true });
        } catch (e) {
          console.error("[api/decants] PATCH", e);
          return json({ error: "No se pudo actualizar" }, 500);
        }
      },

      DELETE: async ({ request }) => {
        if (!esAdmin(request)) return json({ error: "Contraseña incorrecta" }, 401);
        try {
          const { id } = (await request.json()) as { id?: string };
          if (!id) return json({ error: "Datos inválidos" }, 400);
          await del(`decants/${id}.json`);
          return json({ ok: true });
        } catch (e) {
          console.error("[api/decants] DELETE", e);
          return json({ error: "No se pudo eliminar" }, 500);
        }
      },
    },
  },
});
