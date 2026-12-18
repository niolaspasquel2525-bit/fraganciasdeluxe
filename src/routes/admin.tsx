import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ClipboardList,
  Droplet,
  ExternalLink,
  FileText,
  Inbox,
  LayoutGrid,
  Layers,
  LogOut,
  MessageSquareQuote,
  Package,
  Ticket,
  TrendingUp,
  Users,
} from "lucide-react";
import { IconoWhatsApp } from "@/components/site/IconoWhatsApp";
import { PERFUMES, SUBCATEGORIAS } from "@/lib/perfumes-data";
import { CATEGORIAS as CATEGORIAS_SITIO } from "@/lib/categorias-data";
import { obtenerCodigos, type CodigoPromo } from "@/lib/codigos";
import { CAMPOS_PEDIDO_DEFAULT, TIPOS_CAMPO, slugifyClave, type CampoPedido } from "@/lib/campos-pedido";
import type { Perfume, Subcategoria } from "@/lib/fraganciasdeluxe";
import type { CatalogoCategoria } from "@/lib/apariencia";
import type { ItemCarrito } from "@/contexts/CartContext";
import { Logo } from "@/components/site/Logo";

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

/**
 * Mismo orden y estructura que el panel de nefertumdecants: Perfumes primero,
 * luego Pedidos, nuestras herramientas de negocio, y al final las secciones
 * de configuración del catálogo (Códigos/Categorías/Subcategorías/Formulario).
 */
const SECCIONES = [
  { id: "perfumes", etiqueta: "Perfumes", Icono: Package },
  { id: "pedidos", etiqueta: "Pedidos", Icono: ClipboardList },
  { id: "cotizaciones", etiqueta: "Cotizaciones", Icono: MessageSquareQuote },
  { id: "ventas", etiqueta: "Ventas", Icono: TrendingUp },
  { id: "decants", etiqueta: "Decants", Icono: Droplet },
  { id: "clientes", etiqueta: "Clientes", Icono: Users },
  { id: "codigos", etiqueta: "Códigos", Icono: Ticket },
  { id: "categorias", etiqueta: "Categorías", Icono: LayoutGrid },
  { id: "subcategorias", etiqueta: "Subcategorías", Icono: Layers },
  { id: "formulario", etiqueta: "Formulario", Icono: FileText },
] as const;

type SeccionId = (typeof SECCIONES)[number]["id"];

function diasDesde(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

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

/** Color del pill de estado según su significado (nuevo/pendiente, en curso, cerrado bien, cancelado). */
function claseEstado(estado: string): string {
  switch (estado) {
    case "Nuevo":
      return "border-gold/60 bg-gold/15 text-gold-bright";
    case "Confirmado":
    case "Respondido":
    case "Enviado":
      return "border-[#2f8f5f]/50 bg-[#2f8f5f]/15 text-[#3fb377]";
    case "Cerrado":
      return "border-border bg-card/60 text-muted-foreground";
    case "Cancelado":
      return "border-destructive/50 bg-destructive/15 text-destructive";
    default:
      return "border-border bg-background text-foreground";
  }
}

function BotonWhatsApp({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-full border border-[#25D366]/40 bg-[#25D366]/10 px-3 py-1.5 text-xs font-medium text-[#1ebe5b] transition-all hover:border-[#25D366] hover:bg-[#25D366]/20 active:scale-[0.96]"
    >
      <IconoWhatsApp className="h-3.5 w-3.5" />
      WhatsApp
    </a>
  );
}

function EstadoVacio({ texto }: { texto: string }) {
  return (
    <div className="flex flex-col items-center gap-2.5 px-3 py-12 text-center text-muted-foreground">
      <Inbox aria-hidden="true" className="h-8 w-8 text-muted-foreground/50" />
      <p className="text-sm">{texto}</p>
    </div>
  );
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
                <td colSpan={columnas.length + 1}>
                  <EstadoVacio texto="Sin filas todavía." />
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
        className="label-caps mt-3 border border-gold px-4 py-2 text-xs text-gold transition-all hover:bg-gold hover:text-background active:scale-[0.97]"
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

  const [seccion, setSeccion] = useState<SeccionId>("perfumes");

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
  const [mostrarNuevaCotizacion, setMostrarNuevaCotizacion] = useState(false);
  const [nuevaCotizacion, setNuevaCotizacion] = useState({ nombre: "", contacto: "", item: "", notas: "" });

  const [decants, setDecants] = useState<Decant[]>([]);
  const [decantsCargados, setDecantsCargados] = useState(false);
  const [nuevoDecant, setNuevoDecant] = useState({ marca: "", nombre: "", ml_totales: "" });

  const activoRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activoRef.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [seccion]);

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
    if (autenticado && seccion === "cotizaciones" && !cotizacionesCargadas) {
      void cargarCotizaciones();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autenticado, seccion]);

  const cargarDecants = async () => {
    try {
      const r = await fetch("/api/decants", { headers: { "x-admin-password": password } });
      if (r.ok) {
        const data = await r.json();
        setDecants(data.decants ?? []);
      }
    } finally {
      setDecantsCargados(true);
    }
  };

  useEffect(() => {
    if (autenticado && seccion === "decants" && !decantsCargados) {
      void cargarDecants();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autenticado, seccion]);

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

  const crearCotizacion = async () => {
    const { nombre, contacto, item, notas } = nuevaCotizacion;
    if (!nombre.trim() || !contacto.trim() || !item.trim()) return;
    try {
      const r = await fetch("/api/cotizaciones", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          nombre: nombre.trim(),
          contacto: contacto.trim(),
          item: item.trim(),
          notas: notas.trim(),
        }),
      });
      if (r.ok) {
        setNuevaCotizacion({ nombre: "", contacto: "", item: "", notas: "" });
        setMostrarNuevaCotizacion(false);
        setCotizacionesCargadas(false);
        void cargarCotizaciones();
      }
    } catch {
      // el usuario puede reintentar desde el formulario
    }
  };

  const crearDecant = async () => {
    const mlTotales = Number(nuevoDecant.ml_totales);
    if (!nuevoDecant.marca.trim() || !nuevoDecant.nombre.trim() || !Number.isFinite(mlTotales) || mlTotales <= 0) {
      return;
    }
    try {
      const r = await fetch("/api/decants", {
        method: "POST",
        headers: { "content-type": "application/json", "x-admin-password": password },
        body: JSON.stringify({
          marca: nuevoDecant.marca.trim(),
          nombre: nuevoDecant.nombre.trim(),
          ml_totales: mlTotales,
        }),
      });
      if (r.ok) {
        setNuevoDecant({ marca: "", nombre: "", ml_totales: "" });
        setDecantsCargados(false);
        void cargarDecants();
      }
    } catch {
      // el usuario puede reintentar
    }
  };

  const descontarMl = async (decant: Decant, ml: number) => {
    const restante = Math.max(0, decant.ml_restantes - ml);
    setDecants((ds) => ds.map((d) => (d.id === decant.id ? { ...d, ml_restantes: restante, agotado: restante <= 0 } : d)));
    await fetch("/api/decants", {
      method: "PATCH",
      headers: { "content-type": "application/json", "x-admin-password": password },
      body: JSON.stringify({ id: decant.id, ml_restantes: restante }),
    }).catch(() => {});
  };

  const eliminarDecant = async (id: string) => {
    setDecants((ds) => ds.filter((d) => d.id !== id));
    await fetch("/api/decants", {
      method: "DELETE",
      headers: { "content-type": "application/json", "x-admin-password": password },
      body: JSON.stringify({ id }),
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
          className="w-full max-w-sm rounded-2xl border border-border bg-card/40 p-8 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.5)]"
        >
          <Logo size={44} />
          <h1 className="display-italic mt-4 text-2xl text-foreground">Panel Fragancias Deluxe</h1>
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
            className="label-caps mt-5 w-full border border-gold bg-gold px-4 py-3 text-background transition-all hover:bg-gold-bright active:scale-[0.97] disabled:opacity-60 disabled:active:scale-100"
          >
            {comprobando ? "Entrando…" : "Entrar"}
          </button>
        </form>
      </div>
    );
  }

  const botonGuardarCatalogo = (
    <div className="mt-8 flex items-center gap-4 border-t border-border pt-6">
      <button
        type="button"
        onClick={() => void guardarCatalogo()}
        disabled={guardando}
        className="label-caps border border-gold bg-gold px-6 py-3 text-xs text-background transition-all hover:bg-gold-bright active:scale-[0.97] disabled:opacity-60 disabled:active:scale-100"
      >
        {guardando ? "Guardando…" : "Guardar catálogo"}
      </button>
      {mensajeGuardado && <p className="text-sm text-muted-foreground">{mensajeGuardado}</p>}
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-8">
          <span className="flex items-center gap-3">
            <Logo size={36} />
            <span className="label-caps hidden text-foreground sm:inline">Panel</span>
          </span>
          <div className="flex items-center gap-2">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="label-caps flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-foreground transition-colors hover:border-gold hover:text-gold-bright"
            >
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
              Ver página
            </a>
            <button
              type="button"
              onClick={() => {
                sessionStorage.removeItem(CLAVE_SESION);
                setAutenticado(false);
                setPassword("");
              }}
              className="label-caps flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-muted-foreground transition-colors hover:border-gold hover:text-gold-bright"
            >
              <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </div>

        <nav aria-label="Secciones del panel" className="border-t border-border/60">
          <ul className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-2.5 sm:flex-wrap sm:overflow-visible sm:px-8 [&::-webkit-scrollbar]:hidden">
            {SECCIONES.map(({ id, etiqueta, Icono }) => {
              const activa = seccion === id;
              const contador =
                id === "pedidos" ? pedidos.length : id === "cotizaciones" ? cotizaciones.length : null;
              return (
                <li key={id} className="shrink-0">
                  <button
                    type="button"
                    ref={activa ? activoRef : undefined}
                    onClick={() => setSeccion(id)}
                    aria-current={activa ? "page" : undefined}
                    className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors ${
                      activa
                        ? "border-gold bg-gold text-background"
                        : "border-border bg-background/60 text-foreground hover:border-gold hover:text-gold-bright"
                    }`}
                  >
                    <Icono aria-hidden="true" className="h-4 w-4" />
                    {etiqueta}
                    {contador !== null && ` (${contador})`}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
        {!catalogoCargado &&
          (["perfumes", "codigos", "categorias", "subcategorias", "formulario"] as const).includes(
            seccion as "perfumes" | "codigos" | "categorias" | "subcategorias" | "formulario",
          ) && <p className="text-sm text-muted-foreground">Cargando catálogo…</p>}

        {seccion === "perfumes" && catalogoCargado && (
          <div>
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
            {botonGuardarCatalogo}
          </div>
        )}

        {seccion === "codigos" && catalogoCargado && (
          <div>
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
            {botonGuardarCatalogo}
          </div>
        )}

        {seccion === "categorias" && catalogoCargado && (
          <div>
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
            {botonGuardarCatalogo}
          </div>
        )}

        {seccion === "subcategorias" && catalogoCargado && (
          <div>
            <TablaEditable
              filas={subcategorias}
              onChange={setSubcategorias}
              onAgregar={() =>
                setSubcategorias((ss) => [...ss, { id: uid(), categoria: "Árabes", nombre: "", orden: ss.length }])
              }
              onQuitar={(id) => setSubcategorias((ss) => ss.filter((s) => s.id !== id))}
              etiquetaAgregar="+ Agregar subcategoría"
              columnas={[
                { key: "nombre", label: "Nombre", tipo: "text" },
                { key: "categoria", label: "Categoría", tipo: "select", opciones: ["Árabes", "Diseñador"] },
                { key: "orden", label: "Orden", tipo: "number" },
              ]}
            />
            {botonGuardarCatalogo}
          </div>
        )}

        {seccion === "formulario" && catalogoCargado && (
          <div>
            <TablaEditable
              filas={campos}
              onChange={(filas) =>
                setCampos(filas.map((f) => ({ ...f, clave: slugifyClave(f.etiqueta || f.clave) })))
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
            {botonGuardarCatalogo}
          </div>
        )}

        {seccion === "pedidos" && (
          <div className="overflow-x-auto rounded-lg border border-border">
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
                    <td colSpan={6}>
                      <EstadoVacio texto="Todavía no hay pedidos. Aparecerán aquí en cuanto alguien complete el carrito." />
                    </td>
                  </tr>
                )}
                {pedidos.map((p) => {
                  const telefono = telefonoDe(p.campos_cliente);
                  return (
                    <tr key={p.id} className="border-b border-border/50 align-top transition-colors hover:bg-card/40">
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
                          className={`rounded-full border px-3 py-1 text-xs font-medium ${claseEstado(p.estado)}`}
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
                          <BotonWhatsApp
                            href={waLinkNumero(
                              telefono,
                              `Hola, te escribo por tu pedido de Fragancias Deluxe del ${fecha(p.creado)}.`,
                            )}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {seccion === "cotizaciones" && (
          <div>
            <button
              type="button"
              onClick={() => setMostrarNuevaCotizacion((v) => !v)}
              className="label-caps border border-gold px-4 py-2 text-xs text-gold transition-all hover:bg-gold hover:text-background active:scale-[0.97]"
            >
              {mostrarNuevaCotizacion ? "Cancelar" : "+ Nueva cotización"}
            </button>

            {mostrarNuevaCotizacion && (
              <div className="mt-4 grid gap-3 rounded-lg border border-border bg-card/30 p-4 sm:grid-cols-2">
                <input
                  type="text"
                  value={nuevaCotizacion.nombre}
                  onChange={(e) => setNuevaCotizacion((v) => ({ ...v, nombre: e.target.value }))}
                  placeholder="Nombre del cliente"
                  className="rounded border border-input bg-background px-3 py-2 text-foreground"
                />
                <input
                  type="text"
                  value={nuevaCotizacion.contacto}
                  onChange={(e) => setNuevaCotizacion((v) => ({ ...v, contacto: e.target.value }))}
                  placeholder="Celular o contacto"
                  className="rounded border border-input bg-background px-3 py-2 text-foreground"
                />
                <input
                  type="text"
                  value={nuevaCotizacion.item}
                  onChange={(e) => setNuevaCotizacion((v) => ({ ...v, item: e.target.value }))}
                  placeholder="Producto a cotizar"
                  className="rounded border border-input bg-background px-3 py-2 text-foreground sm:col-span-2"
                />
                <textarea
                  value={nuevaCotizacion.notas}
                  onChange={(e) => setNuevaCotizacion((v) => ({ ...v, notas: e.target.value }))}
                  placeholder="Notas (opcional)"
                  rows={2}
                  className="rounded border border-input bg-background px-3 py-2 text-foreground sm:col-span-2"
                />
                <button
                  type="button"
                  onClick={() => void crearCotizacion()}
                  className="label-caps justify-self-start border border-gold bg-gold px-5 py-2 text-xs text-background transition-all hover:bg-gold-bright active:scale-[0.97] sm:col-span-2"
                >
                  Guardar cotización
                </button>
              </div>
            )}

            <div className="mt-4 overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-card/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2">Fecha</th>
                    <th className="px-3 py-2">Días</th>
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
                      <td colSpan={7}>
                        <EstadoVacio texto="Todavía no hay cotizaciones. Las de 'bajo pedido' del sitio aparecen aquí." />
                      </td>
                    </tr>
                  )}
                  {cotizaciones.map((c) => {
                    const digitos = c.contacto.replace(/\D/g, "");
                    const esTelefono = digitos.length >= 9;
                    const dias = diasDesde(c.creado);
                    const pendienteVieja = c.estado === "Nuevo" && dias >= 2;
                    return (
                      <tr key={c.id} className="border-b border-border/50 align-top transition-colors hover:bg-card/40">
                        <td className="px-3 py-3 whitespace-nowrap">{fecha(c.creado)}</td>
                        <td className={`px-3 py-3 whitespace-nowrap ${pendienteVieja ? "font-semibold text-destructive" : ""}`}>
                          {dias === 0 ? "Hoy" : `${dias} d`}
                        </td>
                        <td className="px-3 py-3">{c.nombre}</td>
                        <td className="px-3 py-3">{c.contacto}</td>
                        <td className="px-3 py-3">{c.item}</td>
                        <td className="px-3 py-3">
                          <select
                            value={c.estado}
                            onChange={(e) => void cambiarEstadoCotizacion(c.id, e.target.value as Cotizacion["estado"])}
                            className={`rounded-full border px-3 py-1 text-xs font-medium ${claseEstado(c.estado)}`}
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
                            <BotonWhatsApp
                              href={waLinkNumero(digitos, `Hola ${c.nombre}, te escribo por tu consulta de "${c.item}".`)}
                            />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {seccion === "ventas" && <VentasTab pedidos={pedidos} />}

        {seccion === "decants" && (
          <div>
            <div className="grid gap-3 rounded-lg border border-border bg-card/30 p-4 sm:grid-cols-4">
              <input
                type="text"
                value={nuevoDecant.marca}
                onChange={(e) => setNuevoDecant((v) => ({ ...v, marca: e.target.value }))}
                placeholder="Marca"
                className="rounded border border-input bg-background px-3 py-2 text-foreground"
              />
              <input
                type="text"
                value={nuevoDecant.nombre}
                onChange={(e) => setNuevoDecant((v) => ({ ...v, nombre: e.target.value }))}
                placeholder="Nombre del perfume"
                className="rounded border border-input bg-background px-3 py-2 text-foreground"
              />
              <input
                type="number"
                value={nuevoDecant.ml_totales}
                onChange={(e) => setNuevoDecant((v) => ({ ...v, ml_totales: e.target.value }))}
                placeholder="ml del frasco"
                className="rounded border border-input bg-background px-3 py-2 text-foreground"
              />
              <button
                type="button"
                onClick={() => void crearDecant()}
                className="label-caps border border-gold bg-gold px-4 py-2 text-xs text-background transition-all hover:bg-gold-bright active:scale-[0.97]"
              >
                + Registrar frasco abierto
              </button>
            </div>

            {!decantsCargados ? (
              <p className="mt-6 text-sm text-muted-foreground">Cargando…</p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[760px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border bg-card/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-3 py-2">Perfume</th>
                      <th className="px-3 py-2">Abierto</th>
                      <th className="px-3 py-2">ml totales</th>
                      <th className="px-3 py-2">ml restantes</th>
                      <th className="px-3 py-2">Descontar</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {decants.length === 0 && (
                      <tr>
                        <td colSpan={6}>
                          <EstadoVacio texto="No hay frascos abiertos registrados. Usa el formulario de arriba para registrar uno." />
                        </td>
                      </tr>
                    )}
                    {decants.map((d) => {
                      const porcentaje = d.ml_totales > 0 ? (d.ml_restantes / d.ml_totales) * 100 : 0;
                      const bajo = porcentaje <= 15 && !d.agotado;
                      return (
                        <tr key={d.id} className="border-b border-border/50 align-top transition-colors hover:bg-card/40">
                          <td className="px-3 py-3">
                            {d.marca} {d.nombre}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">{fecha(d.creado)}</td>
                          <td className="px-3 py-3">{d.ml_totales} ml</td>
                          <td className={`px-3 py-3 font-semibold ${d.agotado ? "text-destructive" : bajo ? "text-destructive" : ""}`}>
                            {d.agotado ? "Agotado" : `${d.ml_restantes} ml`}
                            {bajo && !d.agotado && " — ¡Se está acabando!"}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex gap-1">
                              {[3, 5, 10].map((ml) => (
                                <button
                                  key={ml}
                                  type="button"
                                  disabled={d.agotado || d.ml_restantes < ml}
                                  onClick={() => void descontarMl(d, ml)}
                                  className="rounded border border-border px-2 py-1 text-xs text-foreground transition-colors hover:border-gold disabled:opacity-40"
                                >
                                  -{ml} ml
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => void eliminarDecant(d.id)}
                              className="text-xs text-destructive hover:underline"
                            >
                              Quitar
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {seccion === "clientes" && <ClientesTab pedidos={pedidos} />}
      </div>
    </div>
  );
}

function VentasTab({ pedidos }: { pedidos: Pedido[] }) {
  const activos = pedidos.filter((p) => p.estado !== "Cancelado");
  const ahora = Date.now();
  const unDia = 86_400_000;
  const inicioHoy = new Date();
  inicioHoy.setHours(0, 0, 0, 0);
  const haceUnaSemana = ahora - 7 * unDia;
  const inicioMes = new Date();
  inicioMes.setDate(1);
  inicioMes.setHours(0, 0, 0, 0);

  const sumaDesde = (desde: number) =>
    activos
      .filter((p) => new Date(p.creado).getTime() >= desde)
      .reduce((acc, p) => acc + p.total, 0);

  const totalHoy = sumaDesde(inicioHoy.getTime());
  const totalSemana = sumaDesde(haceUnaSemana);
  const totalMes = sumaDesde(inicioMes.getTime());

  const conteoProductos = new Map<string, { nombre: string; cantidad: number }>();
  for (const p of activos) {
    for (const it of p.items) {
      const clave = `${it.marca} ${it.nombre}`;
      const actual = conteoProductos.get(clave) ?? { nombre: clave, cantidad: 0 };
      actual.cantidad += it.cantidad;
      conteoProductos.set(clave, actual);
    }
  }
  const topProductos = Array.from(conteoProductos.values())
    .sort((a, b) => b.cantidad - a.cantidad)
    .slice(0, 5);

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Hoy", totalHoy],
          ["Últimos 7 días", totalSemana],
          ["Este mes", totalMes],
        ].map(([label, valor]) => (
          <div
            key={label as string}
            className="rounded-lg border border-border bg-card/30 p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/40 hover:shadow-[0_18px_40px_-24px_rgba(180,146,76,0.5)]"
          >
            <p className="label-caps text-xs text-muted-foreground">{label}</p>
            <p className="display-italic mt-2 text-3xl text-foreground">${(valor as number).toFixed(2)}</p>
          </div>
        ))}
      </div>

      <div className="mt-8">
        <p className="label-caps text-xs text-muted-foreground">Más vendidos</p>
        <div className="mt-3 overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[420px] border-collapse text-sm">
            <tbody>
              {topProductos.length === 0 && (
                <tr>
                  <td className="px-3 py-6 text-center text-muted-foreground">Todavía no hay pedidos registrados.</td>
                </tr>
              )}
              {topProductos.map((p) => (
                <tr key={p.nombre} className="border-b border-border/50">
                  <td className="px-3 py-2">{p.nombre}</td>
                  <td className="px-3 py-2 text-right text-muted-foreground">{p.cantidad} unidades</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ClientesTab({ pedidos }: { pedidos: Pedido[] }) {
  type Cliente = {
    clave: string;
    nombre: string;
    telefono: string | null;
    pedidos: number;
    total: number;
    ultimo: string;
  };

  const clientes = new Map<string, Cliente>();
  for (const p of pedidos) {
    const telefono = telefonoDe(p.campos_cliente);
    const nombre = Object.values(p.campos_cliente)[0] ?? "Cliente";
    const clave = telefono ?? nombre;
    const actual = clientes.get(clave) ?? { clave, nombre, telefono, pedidos: 0, total: 0, ultimo: p.creado };
    actual.pedidos += 1;
    actual.total += p.total;
    if (p.creado > actual.ultimo) actual.ultimo = p.creado;
    clientes.set(clave, actual);
  }
  const lista = Array.from(clientes.values()).sort((a, b) => b.total - a.total);

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-border bg-card/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-3 py-2">Cliente</th>
            <th className="px-3 py-2">Pedidos</th>
            <th className="px-3 py-2">Total comprado</th>
            <th className="px-3 py-2">Último pedido</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {lista.length === 0 && (
            <tr>
              <td colSpan={5}>
                <EstadoVacio texto="Todavía no hay clientes registrados. Se arman solos a partir de los pedidos." />
              </td>
            </tr>
          )}
          {lista.map((c) => (
            <tr key={c.clave} className="border-b border-border/50">
              <td className="px-3 py-3">{c.nombre}</td>
              <td className="px-3 py-3">{c.pedidos}</td>
              <td className="px-3 py-3">${c.total.toFixed(2)}</td>
              <td className="px-3 py-3 whitespace-nowrap">{fecha(c.ultimo)}</td>
              <td className="px-3 py-3 whitespace-nowrap">
                {c.telefono && (
                  <BotonWhatsApp
                    href={waLinkNumero(c.telefono, `Hola ${c.nombre}, te escribo de Fragancias Deluxe.`)}
                  />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
