import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PERFUMES, SUBCATEGORIAS } from "@/lib/perfumes-data";
import { CATEGORIAS as CATEGORIAS_SITIO } from "@/lib/categorias-data";
import { obtenerCodigos, type CodigoPromo } from "@/lib/codigos";
import { CAMPOS_PEDIDO_DEFAULT, TIPOS_CAMPO, slugifyClave, type CampoPedido } from "@/lib/campos-pedido";
import type { Perfume, Subcategoria } from "@/lib/fraganciasdeluxe";
import type { CatalogoCategoria } from "@/lib/apariencia";
import type { ItemCarrito } from "@/contexts/CartContext";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Panel — Fragancias Deluxe" }] }),
  component: AdminPage,
});

const CLAVE_SESION = "fd_admin_password";

type Pedido = {
  id: string;
  creado: string;
  items: ItemCarrito[];
  campos_cliente: Record<string, string>;
  total: number;
  estado: "Nuevo" | "Confirmado" | "Enviado" | "Cancelado";
};

type Cotizacion = {
  id: string;
  creado: string;
  nombre: string;
  contacto: string;
  item: string;
  notas: string;
  estado: "Nuevo" | "Respondido" | "Cerrado";
};

function telefonoDe(campos: Record<string, string>): string | null {
  const entradas = Object.entries(campos);
  for (const [clave, valor] of entradas) {
    if (/celular|whatsapp|telefono|contacto/i.test(clave)) {
      const digitos = valor.replace(/\D/g, "");
      if (digitos.length >= 9) return digitos;
    }
  }
  for (const valor of Object.values(campos)) {
    const digitos = valor.replace(/\D/g, "");
    if (digitos.length >= 9 && digitos.length <= 13) return digitos;
  }
  return null;
}

function waLinkNumero(numeroCrudo: string, mensaje: string) {
  let n = numeroCrudo.replace(/\D/g, "");
  if (n.startsWith("0")) n = "593" + n.slice(1);
  else if (!n.startsWith("593")) n = "593" + n;
  return `https://api.whatsapp.com/send?phone=${n}&text=${encodeURIComponent(mensaje)}`;
}

function fecha(iso: string) {
  try {
    return new Date(iso).toLocaleString("es-EC", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return iso;
  }
}

function uid() {
  return crypto.randomUUID();
}

type Columna<T> = {
  key: keyof T;
  label: string;
  tipo: "text" | "number" | "checkbox" | "select";
  opciones?: readonly string[];
};

function TablaEditable<T extends { id: string }>({
  filas,
  columnas,
  onChange,
  onAgregar,
  onQuitar,
  etiquetaAgregar,
}: {
  filas: T[];
  columnas: Columna<T>[];
  onChange: (filas: T[]) => void;
  onAgregar: () => void;
  onQuitar: (id: string) => void;
  etiquetaAgregar: string;
}) {
  const setCampo = (id: string, key: keyof T, valor: unknown) => {
    onChange(filas.map((f) => (f.id === id ? { ...f, [key]: valor } : f)));
  };

  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-card/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
              {columnas.map((c) => (
                <th key={String(c.key)} className="px-2 py-2 font-medium">
                  {c.label}
                </th>
              ))}
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {filas.length === 0 && (
              <tr>
                <td colSpan={columnas.length + 1} className="px-2 py-6 text-center text-muted-foreground">
                  Sin filas todavía.
                </td>
              </tr>
            )}
            {filas.map((f) => (
              <tr key={f.id} className="border-b border-border/50">
                {columnas.map((c) => (
                  <td key={String(c.key)} className="px-2 py-1.5">
                    {c.tipo === "checkbox" ? (
                      <input
                        type="checkbox"
                        checked={Boolean(f[c.key])}
                        onChange={(e) => setCampo(f.id, c.key, e.target.checked)}
                      />
                    ) : c.tipo === "select" ? (
                      <select
                        value={String(f[c.key] ?? "")}
                        onChange={(e) => setCampo(f.id, c.key, e.target.value)}
                        className="w-full rounded border border-input bg-background px-1.5 py-1 text-foreground"
                      >
                        {(c.opciones ?? []).map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={c.tipo === "number" ? "number" : "text"}
                        value={f[c.key] === null || f[c.key] === undefined ? "" : String(f[c.key])}
                        onChange={(e) =>
                          setCampo(
                            f.id,
                            c.key,
                            c.tipo === "number"
                              ? e.target.value === ""
                                ? null
                                : Number(e.target.value)
                              : e.target.value,
                          )
                        }
                        className="w-full min-w-[6rem] rounded border border-input bg-background px-1.5 py-1 text-foreground"
                      />
                    )}
                  </td>
                ))}
                <td className="px-2 py-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => onQuitar(f.id)}
                    className="text-xs text-destructive hover:underline"
                  >
                    Quitar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        onClick={onAgregar}
        className="label-caps mt-3 border border-gold px-4 py-2 text-xs text-gold transition-colors hover:bg-gold hover:text-background"
      >
        {etiquetaAgregar}
      </button>
    </div>
  );
}

function AdminPage() {
  const [password, setPassword] = useState("");
  const [autenticado, setAutenticado] = useState(false);
  const [comprobando, setComprobando] = useState(false);
  const [error, setError] = useState("");

  const [catTab, setCatTab] = useState<"productos" | "categorias" | "subcategorias" | "codigos" | "campos">(
    "productos",
  );
  const [tabPrincipal, setTabPrincipal] = useState<"catalogo" | "pedidos" | "cotizaciones">("catalogo");

  const [productos, setProductos] = useState<Perfume[]>([]);
  const [categorias, setCategorias] = useState<CatalogoCategoria[]>([]);
  const [subcategorias, setSubcategorias] = useState<Subcategoria[]>([]);
  const [codigos, setCodigos] = useState<CodigoPromo[]>([]);
  const [campos, setCampos] = useState<CampoPedido[]>([]);
  const [catalogoCargado, setCatalogoCargado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensajeGuardado, setMensajeGuardado] = useState<string | null>(null);

  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);
  const [cotizacionesCargadas, setCotizacionesCargadas] = useState(false);

  const entrar = async (passwordIntento: string) => {
    setComprobando(true);
    setError("");
    try {
      const r = await fetch("/api/pedidos", { headers: { "x-admin-password": passwordIntento } });
      if (r.status === 401) {
        setError("Contraseña incorrecta.");
        sessionStorage.removeItem(CLAVE_SESION);
        return;
      }
      const data = await r.json();
      setPedidos(data.pedidos ?? []);
      sessionStorage.setItem(CLAVE_SESION, passwordIntento);
      setPassword(passwordIntento);
      setAutenticado(true);
    } catch {
      setError("No pudimos conectar. Intenta de nuevo.");
    } finally {
      setComprobando(false);
    }
  };

  useEffect(() => {
    const guardada = sessionStorage.getItem(CLAVE_SESION);
    if (guardada) void entrar(guardada);
    // Solo al montar: revisa si ya había una sesión abierta en este navegador.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!autenticado) return;
    (async () => {
      try {
        const r = await fetch("/api/catalogo", { cache: "no-store" });
        if (r.ok) {
          const data = await r.json();
          setProductos(data.productos ?? []);
          setCategorias(data.categorias ?? []);
          setSubcategorias(data.subcategorias ?? []);
          setCodigos(data.codigos ?? []);
          setCampos(data.campos_pedido ?? []);
        } else {
          setProductos(PERFUMES);
          setCategorias(CATEGORIAS_SITIO);
          setSubcategorias(SUBCATEGORIAS);
          setCodigos(obtenerCodigos());
          setCampos(CAMPOS_PEDIDO_DEFAULT);
        }
      } finally {
        setCatalogoCargado(true);
      }
    })();
  }, [autenticado]);

  const cargarCotizaciones = async () => {
    try {
      const r = await fetch("/api/cotizaciones", { headers: { "x-admin-password": password } });
      if (r.ok) {
        const data = await r.json();
        setCotizaciones(data.cotizaciones ?? []);
      }
    } finally {
      setCotizacionesCargadas(true);
    }
  };

  useEffect(() => {
    if (autenticado && tabPrincipal === "cotizaciones" && !cotizacionesCargadas) {
      void cargarCotizaciones();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autenticado, tabPrincipal]);

  const guardarCatalogo = async () => {
    setGuardando(true);
    setMensajeGuardado(null);
    try {
      const r = await fetch("/api/catalogo", {
        method: "POST",
        headers: { "content-type": "application/json", "x-admin-password": password },
        body: JSON.stringify({ productos, categorias, subcategorias, codigos, campos_pedido: campos }),
      });
      if (r.ok) {
        setMensajeGuardado("Guardado. Los cambios ya están en el sitio.");
      } else {
        const data = await r.json().catch(() => ({ error: "no se pudo guardar" }));
        setMensajeGuardado(`Error: ${data.error ?? "no se pudo guardar"}`);
      }
    } catch {
      setMensajeGuardado("No pudimos guardar. Revisa tu conexión.");
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstadoPedido = async (id: string, estado: Pedido["estado"]) => {
    setPedidos((ps) => ps.map((p) => (p.id === id ? { ...p, estado } : p)));
    await fetch("/api/pedidos", {
      method: "PATCH",
      headers: { "content-type": "application/json", "x-admin-password": password },
      body: JSON.stringify({ id, estado }),
    }).catch(() => {});
  };

  const cambiarEstadoCotizacion = async (id: string, estado: Cotizacion["estado"]) => {
    setCotizaciones((cs) => cs.map((c) => (c.id === id ? { ...c, estado } : c)));
    await fetch("/api/cotizaciones", {
      method: "PATCH",
      headers: { "content-type": "application/json", "x-admin-password": password },
      body: JSON.stringify({ id, estado }),
    }).catch(() => {});
  };

  if (!autenticado) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void entrar(password);
          }}
          className="w-full max-w-sm rounded-2xl border border-border bg-card/40 p-8"
        >
          <h1 className="display-italic text-2xl text-foreground">Panel Fragancias Deluxe</h1>
          <p className="mt-2 text-sm text-muted-foreground">Ingresa la contraseña del negocio.</p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Contraseña"
            autoFocus
            className="mt-6 w-full rounded-lg border border-input bg-background px-4 py-3 text-foreground focus:border-gold focus:outline-none"
          />
          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
          <button
            type="submit"
            disabled={comprobando || !password}
            className="label-caps mt-5 w-full border border-gold bg-gold px-4 py-3 text-background transition-colors hover:bg-gold-bright disabled:opacity-60"
          >
            {comprobando ? "Entrando…" : "Entrar"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-background px-4 py-10 text-foreground sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="display-italic text-3xl">Panel del negocio</h1>
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem(CLAVE_SESION);
              setAutenticado(false);
              setPassword("");
            }}
            className="label-caps text-xs text-muted-foreground hover:text-foreground"
          >
            Cerrar sesión
          </button>
        </div>

        <div className="mt-8 flex gap-2 border-b border-border">
          {([
            ["catalogo", "Catálogo"],
            ["pedidos", `Pedidos (${pedidos.length})`],
            ["cotizaciones", `Cotizaciones (${cotizaciones.length})`],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTabPrincipal(id)}
              className={`label-caps -mb-px border-b-2 px-4 py-3 text-xs transition-colors ${
                tabPrincipal === id
                  ? "border-gold text-gold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tabPrincipal === "catalogo" && (
          <div className="mt-6">
            {!catalogoCargado ? (
              <p className="text-sm text-muted-foreground">Cargando catálogo…</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {([
                    ["productos", `Productos (${productos.length})`],
                    ["categorias", `Categorías (${categorias.length})`],
                    ["subcategorias", `Subcategorías (${subcategorias.length})`],
                    ["codigos", `Códigos (${codigos.length})`],
                    ["campos", `Campos del pedido (${campos.length})`],
                  ] as const).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCatTab(id)}
                      className={`label-caps rounded-full border px-4 py-2 text-[0.7rem] transition-colors ${
                        catTab === id
                          ? "border-gold bg-gold text-background"
                          : "border-border text-muted-foreground hover:border-gold/50 hover:text-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="mt-6">
                  {catTab === "productos" && (
                    <TablaEditable
                      filas={productos}
                      onChange={setProductos}
                      onAgregar={() =>
                        setProductos((ps) => [
                          ...ps,
                          {
                            id: uid(),
                            categoria: "Árabes",
                            marca: "",
                            nombre: "",
                            acordes: "",
                            precio_3ml: null,
                            precio_5ml: null,
                            precio_10ml: null,
                            tamano_frasco: null,
                            precio_frasco: null,
                            estado: "Disponible",
                            imagen_url: null,
                            es_frasco_completo: false,
                            es_bajo_pedido: false,
                            genero: "Unisex",
                            subcategoria_id: null,
                            created_at: new Date().toISOString(),
                          },
                        ])
                      }
                      onQuitar={(id) => setProductos((ps) => ps.filter((p) => p.id !== id))}
                      etiquetaAgregar="+ Agregar producto"
                      columnas={[
                        { key: "marca", label: "Marca", tipo: "text" },
                        { key: "nombre", label: "Nombre", tipo: "text" },
                        { key: "acordes", label: "Acordes", tipo: "text" },
                        { key: "categoria", label: "Categoría", tipo: "select", opciones: ["Árabes", "Diseñador"] },
                        { key: "genero", label: "Género", tipo: "select", opciones: ["Hombre", "Mujer", "Unisex"] },
                        { key: "precio_frasco", label: "Precio ($)", tipo: "number" },
                        { key: "estado", label: "Estado", tipo: "text" },
                        { key: "es_bajo_pedido", label: "Bajo pedido", tipo: "checkbox" },
                        { key: "imagen_url", label: "URL de imagen", tipo: "text" },
                      ]}
                    />
                  )}

                  {catTab === "categorias" && (
                    <TablaEditable
                      filas={categorias}
                      onChange={setCategorias}
                      onAgregar={() =>
                        setCategorias((cs) => [
                          ...cs,
                          { id: uid(), slug: "", etiqueta: "", icono: null, imagen_url: null, visible: true, orden: cs.length },
                        ])
                      }
                      onQuitar={(id) => setCategorias((cs) => cs.filter((c) => c.id !== id))}
                      etiquetaAgregar="+ Agregar categoría"
                      columnas={[
                        { key: "etiqueta", label: "Etiqueta", tipo: "text" },
                        { key: "slug", label: "Slug (identificador)", tipo: "text" },
                        { key: "imagen_url", label: "URL de imagen", tipo: "text" },
                        { key: "orden", label: "Orden", tipo: "number" },
                        { key: "visible", label: "Visible", tipo: "checkbox" },
                      ]}
                    />
                  )}

                  {catTab === "subcategorias" && (
                    <TablaEditable
                      filas={subcategorias}
                      onChange={setSubcategorias}
                      onAgregar={() =>
                        setSubcategorias((ss) => [
                          ...ss,
                          { id: uid(), categoria: "Árabes", nombre: "", orden: ss.length },
                        ])
                      }
                      onQuitar={(id) => setSubcategorias((ss) => ss.filter((s) => s.id !== id))}
                      etiquetaAgregar="+ Agregar subcategoría"
                      columnas={[
                        { key: "nombre", label: "Nombre", tipo: "text" },
                        { key: "categoria", label: "Categoría", tipo: "select", opciones: ["Árabes", "Diseñador"] },
                        { key: "orden", label: "Orden", tipo: "number" },
                      ]}
                    />
                  )}

                  {catTab === "codigos" && (
                    <TablaEditable
                      filas={codigos.map((c) => ({ ...c, id: c.codigo }))}
                      onChange={(filas) => setCodigos(filas.map(({ id: _id, ...resto }) => resto))}
                      onAgregar={() =>
                        setCodigos((cs) => [
                          ...cs,
                          { codigo: "NUEVO", tipo: "porcentaje", valor: 10, descripcion: "", compra_minima: 0 },
                        ])
                      }
                      onQuitar={(id) => setCodigos((cs) => cs.filter((c) => c.codigo !== id))}
                      etiquetaAgregar="+ Agregar código"
                      columnas={[
                        { key: "codigo", label: "Código", tipo: "text" },
                        { key: "tipo", label: "Tipo", tipo: "select", opciones: ["porcentaje", "monto", "decant_gratis"] },
                        { key: "valor", label: "Valor", tipo: "number" },
                        { key: "compra_minima", label: "Compra mínima ($)", tipo: "number" },
                        { key: "descripcion", label: "Descripción", tipo: "text" },
                      ]}
                    />
                  )}

                  {catTab === "campos" && (
                    <TablaEditable
                      filas={campos}
                      onChange={(filas) =>
                        setCampos(
                          filas.map((f) => ({
                            ...f,
                            clave: slugifyClave(f.etiqueta || f.clave),
                          })),
                        )
                      }
                      onAgregar={() =>
                        setCampos((cs) => [
                          ...cs,
                          {
                            id: uid(),
                            clave: "nuevo_campo",
                            etiqueta: "Nuevo campo",
                            tipo: "texto",
                            placeholder: "",
                            requerido: true,
                            activo: true,
                            orden: cs.length,
                          },
                        ])
                      }
                      onQuitar={(id) => setCampos((cs) => cs.filter((c) => c.id !== id))}
                      etiquetaAgregar="+ Agregar campo"
                      columnas={[
                        { key: "etiqueta", label: "Etiqueta", tipo: "text" },
                        { key: "tipo", label: "Tipo", tipo: "select", opciones: TIPOS_CAMPO.map((t) => t.value) },
                        { key: "placeholder", label: "Placeholder", tipo: "text" },
                        { key: "orden", label: "Orden", tipo: "number" },
                        { key: "requerido", label: "Obligatorio", tipo: "checkbox" },
                        { key: "activo", label: "Activo", tipo: "checkbox" },
                      ]}
                    />
                  )}
                </div>

                <div className="mt-8 flex items-center gap-4 border-t border-border pt-6">
                  <button
                    type="button"
                    onClick={() => void guardarCatalogo()}
                    disabled={guardando}
                    className="label-caps border border-gold bg-gold px-6 py-3 text-xs text-background transition-colors hover:bg-gold-bright disabled:opacity-60"
                  >
                    {guardando ? "Guardando…" : "Guardar catálogo"}
                  </button>
                  {mensajeGuardado && <p className="text-sm text-muted-foreground">{mensajeGuardado}</p>}
                </div>
              </>
            )}
          </div>
        )}

        {tabPrincipal === "pedidos" && (
          <div className="mt-6 overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[800px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border bg-card/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2">Fecha</th>
                  <th className="px-3 py-2">Cliente</th>
                  <th className="px-3 py-2">Productos</th>
                  <th className="px-3 py-2">Total</th>
                  <th className="px-3 py-2">Estado</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {pedidos.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">
                      Todavía no hay pedidos.
                    </td>
                  </tr>
                )}
                {pedidos.map((p) => {
                  const telefono = telefonoDe(p.campos_cliente);
                  return (
                    <tr key={p.id} className="border-b border-border/50 align-top">
                      <td className="px-3 py-3 whitespace-nowrap">{fecha(p.creado)}</td>
                      <td className="px-3 py-3">
                        {Object.entries(p.campos_cliente).map(([k, v]) => (
                          <div key={k} className="text-xs text-muted-foreground">
                            <span className="text-foreground">{v}</span>
                          </div>
                        ))}
                      </td>
                      <td className="px-3 py-3">
                        {p.items.map((it, idx) => (
                          <div key={idx} className="text-xs">
                            {it.marca} {it.nombre} ({it.opcion}) x{it.cantidad}
                          </div>
                        ))}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">${p.total.toFixed(2)}</td>
                      <td className="px-3 py-3">
                        <select
                          value={p.estado}
                          onChange={(e) => void cambiarEstadoPedido(p.id, e.target.value as Pedido["estado"])}
                          className="rounded border border-input bg-background px-2 py-1 text-foreground"
                        >
                          {(["Nuevo", "Confirmado", "Enviado", "Cancelado"] as const).map((e) => (
                            <option key={e} value={e}>
                              {e}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {telefono && (
                          <a
                            href={waLinkNumero(
                              telefono,
                              `Hola, te escribo por tu pedido de Fragancias Deluxe del ${fecha(p.creado)}.`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-gold hover:underline"
                          >
                            Escribir por WhatsApp
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tabPrincipal === "cotizaciones" && (
          <div className="mt-6 overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border bg-card/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-2">Fecha</th>
                  <th className="px-3 py-2">Nombre</th>
                  <th className="px-3 py-2">Contacto</th>
                  <th className="px-3 py-2">Producto</th>
                  <th className="px-3 py-2">Estado</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {cotizaciones.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-muted-foreground">
                      Todavía no hay cotizaciones.
                    </td>
                  </tr>
                )}
                {cotizaciones.map((c) => {
                  const digitos = c.contacto.replace(/\D/g, "");
                  const esTelefono = digitos.length >= 9;
                  return (
                    <tr key={c.id} className="border-b border-border/50 align-top">
                      <td className="px-3 py-3 whitespace-nowrap">{fecha(c.creado)}</td>
                      <td className="px-3 py-3">{c.nombre}</td>
                      <td className="px-3 py-3">{c.contacto}</td>
                      <td className="px-3 py-3">{c.item}</td>
                      <td className="px-3 py-3">
                        <select
                          value={c.estado}
                          onChange={(e) => void cambiarEstadoCotizacion(c.id, e.target.value as Cotizacion["estado"])}
                          className="rounded border border-input bg-background px-2 py-1 text-foreground"
                        >
                          {(["Nuevo", "Respondido", "Cerrado"] as const).map((e) => (
                            <option key={e} value={e}>
                              {e}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {esTelefono && (
                          <a
                            href={waLinkNumero(digitos, `Hola ${c.nombre}, te escribo por tu consulta de "${c.item}".`)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-gold hover:underline"
                          >
                            Escribir por WhatsApp
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
