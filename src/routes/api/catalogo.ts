import { createFileRoute } from "@tanstack/react-router";
import { head, put } from "@vercel/blob";

/**
 * Catálogo + configuración editable desde /admin, guardado como un único
 * JSON en Vercel Blob. Esta demo no tiene Supabase: la contraseña compartida
 * en ADMIN_PASSWORD protege la escritura; la lectura es pública.
 */
const PATH = "catalogo/catalogo.json";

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

export const Route = createFileRoute("/api/catalogo")({
  server: {
    handlers: {
      GET: async () => {
        if (!process.env["BLOB_READ_WRITE_TOKEN"]) {
          return json({ error: "Catálogo aún no publicado" }, 404);
        }
        try {
          const meta = await head(PATH);
          const r = await fetch(meta.url, { cache: "no-store" });
          if (!r.ok) throw new Error("blob fetch failed: " + r.status);
          const data = await r.json();
          return json(data, 200, {
            "cache-control": "public, s-maxage=30, stale-while-revalidate=120",
          });
        } catch {
          return json({ error: "Catálogo aún no publicado" }, 404);
        }
      },

      POST: async ({ request }) => {
        if (!esAdmin(request)) return json({ error: "Contraseña incorrecta" }, 401);
        if (!process.env["BLOB_READ_WRITE_TOKEN"]) {
          return json({ error: "Vercel Blob no está configurado" }, 503);
        }
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return json({ error: "JSON inválido" }, 400);
        }
        const b = body as Record<string, unknown>;
        if (
          !Array.isArray(b?.["productos"]) ||
          !Array.isArray(b?.["categorias"]) ||
          !Array.isArray(b?.["subcategorias"]) ||
          !Array.isArray(b?.["codigos"]) ||
          !Array.isArray(b?.["campos_pedido"])
        ) {
          return json(
            { error: "Se espera { productos, categorias, subcategorias, codigos, campos_pedido }" },
            400,
          );
        }
        try {
          await put(PATH, JSON.stringify(b), {
            access: "public",
            contentType: "application/json",
            addRandomSuffix: false,
            allowOverwrite: true,
            cacheControlMaxAge: 0,
          });
          return json({ ok: true });
        } catch (e) {
          console.error("[api/catalogo] POST", e);
          return json({ error: "No se pudo guardar el catálogo" }, 500);
        }
      },
    },
  },
});
