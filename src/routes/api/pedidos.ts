import { createFileRoute } from "@tanstack/react-router";
import { list, put } from "@vercel/blob";

/**
 * Registro de pedidos completados desde el carrito. El checkout sigue
 * abriendo WhatsApp igual que siempre (ver irAWhatsApp en CartDrawer.tsx) —
 * esto solo deja un respaldo del pedido en el panel admin, para que el
 * dueño lo vea aunque pierda el chat. Si esto falla, nunca bloquea ni
 * interrumpe el envío por WhatsApp.
 */
type Pedido = {
  id: string;
  creado: string;
  items: unknown[];
  campos_cliente: Record<string, string>;
  total: number;
  estado: "Nuevo" | "Confirmado" | "Enviado" | "Cancelado";
};

const MAX_PEDIDOS = 500;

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

async function listarPedidos(): Promise<Pedido[]> {
  const { blobs } = await list({ prefix: "pedidos/", limit: MAX_PEDIDOS });
  const filas = await Promise.all(
    blobs.map(async (b) => {
      try {
        const r = await fetch(b.url, { cache: "no-store" });
        if (!r.ok) return null;
        return (await r.json()) as Pedido;
      } catch {
        return null;
      }
    }),
  );
  return filas
    .filter((f): f is Pedido => f !== null)
    .sort((a, b) => b.creado.localeCompare(a.creado));
}

export const Route = createFileRoute("/api/pedidos")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!esAdmin(request)) return json({ error: "Contraseña incorrecta" }, 401);
        if (!process.env["BLOB_READ_WRITE_TOKEN"]) return json({ pedidos: [] });
        try {
          return json({ pedidos: await listarPedidos() });
        } catch (e) {
          console.error("[api/pedidos] GET", e);
          return json({ pedidos: [] });
        }
      },

      POST: async ({ request }) => {
        if (!process.env["BLOB_READ_WRITE_TOKEN"]) return json({ ok: true });
        try {
          const body = (await request.json()) as {
            items?: unknown[];
            campos_cliente?: Record<string, string>;
            total?: number;
          };
          if (!Array.isArray(body.items) || body.items.length === 0) {
            return json({ error: "Pedido vacío" }, 400);
          }
          const pedido: Pedido = {
            id: crypto.randomUUID(),
            creado: new Date().toISOString(),
            items: body.items,
            campos_cliente: body.campos_cliente ?? {},
            total: typeof body.total === "number" ? body.total : 0,
            estado: "Nuevo",
          };
          await put(`pedidos/${pedido.id}.json`, JSON.stringify(pedido), {
            access: "public",
            contentType: "application/json",
            addRandomSuffix: false,
            cacheControlMaxAge: 0,
          });
          return json({ ok: true, id: pedido.id });
        } catch (e) {
          console.error("[api/pedidos] POST", e);
          // Nunca bloquea el checkout: el frontend ignora el resultado de este POST.
          return json({ ok: false }, 200);
        }
      },

      PATCH: async ({ request }) => {
        if (!esAdmin(request)) return json({ error: "Contraseña incorrecta" }, 401);
        try {
          const { id, estado } = (await request.json()) as { id?: string; estado?: string };
          const estadosValidos = ["Nuevo", "Confirmado", "Enviado", "Cancelado"];
          if (!id || !estadosValidos.includes(estado ?? "")) {
            return json({ error: "Datos inválidos" }, 400);
          }
          const pedidos = await listarPedidos();
          const actual = pedidos.find((p) => p.id === id);
          if (!actual) return json({ error: "No existe" }, 404);
          const actualizado: Pedido = { ...actual, estado: estado as Pedido["estado"] };
          await put(`pedidos/${id}.json`, JSON.stringify(actualizado), {
            access: "public",
            contentType: "application/json",
            addRandomSuffix: false,
            allowOverwrite: true,
            cacheControlMaxAge: 0,
          });
          return json({ ok: true });
        } catch (e) {
          console.error("[api/pedidos] PATCH", e);
          return json({ error: "No se pudo actualizar" }, 500);
        }
      },
    },
  },
});
