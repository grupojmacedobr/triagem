"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ClipboardCheck, Database, Home, LogOut, Menu, PackageSearch, ShieldCheck, SlidersHorizontal, Tags, UserPlus, Users, X, ChevronDown } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { podeConsultarPecas, type Perfil } from "@/lib/usuarios";
import Avatar from "@/components/Avatar";
import BotaoTema from "@/components/BotaoTema";
import ColorPickerSistema from "@/components/ColorPickerSistema";
import InactivityGuard from "@/components/InactivityGuard";

type ItemMenu = { href: string; label: string; icone: typeof Home; cor: string; emBreve?: boolean; ver?: (p: Perfil) => boolean };

const ITENS_PRINCIPAIS: ItemMenu[] = [
  { href: "/dashboard", label: "Início", icone: Home, cor: "#93C5FD" },
  { href: "/triagem", label: "Triagem", icone: ClipboardCheck, cor: "#6EE7B7" },
  // 17/12/2026: gerentes das operações
  { href: "/pecas", label: "Consulta de Peças", icone: PackageSearch, cor: "#FDBA74", ver: podeConsultarPecas },
];

type GrupoMenu = { id: string; label: string; icone: typeof Home; cor: string; itens: ItemMenu[] };

const GRUPOS: GrupoMenu[] = [
  {
    id: "configuracoes",
    label: "Configurações",
    icone: SlidersHorizontal,
    cor: "#FCD34D",
    itens: [
      { href: "/configuracoes/base-gspn", label: "Base GSPN", icone: Database, cor: "#C4B5FD" },
      { href: "/configuracoes/categorias", label: "Cadastro Categorias", icone: Tags, cor: "#FDBA74" },
    ],
  },
  {
    id: "sistema",
    label: "Sistema",
    icone: ShieldCheck,
    cor: "#93C5FD",
    itens: [
      { href: "/usuarios", label: "Usuários", icone: Users, cor: "#93C5FD" },
      { href: "/usuarios/novo", label: "Novo usuário", icone: UserPlus, cor: "#6EE7B7" },
    ],
  },
];

/** Moldura de todas as telas internas: menu lateral azul (padrão Smart J.Macedo) + barra branca do topo. */
export default function AppShell({
  titulo,
  perfil,
  children,
}: {
  titulo: string;
  perfil: Perfil;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuAberto, setMenuAberto] = useState(false);
  const [abertos, setAbertos] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(GRUPOS.map((g) => [g.id, g.itens.some((i) => pathname?.startsWith(i.href))]))
  );

  async function sair() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.refresh();
    router.push("/login");
  }

  const nomeCompleto = perfil ? `${perfil.nome} ${perfil.sobrenome}` : "";
  const cargoExibido = perfil?.is_master ? "Administrador" : perfil?.cargo || "";

  function LinkMenu({ item, sub = false }: { item: ItemMenu; sub?: boolean }) {
    const Icone = item.icone;
    const ativo = pathname === item.href || (!sub && item.href !== "/dashboard" && pathname?.startsWith(item.href + "/"));
    return (
      <Link
        href={item.href}
        onClick={() => setMenuAberto(false)}
        className={`flex items-center gap-3 px-3 ${sub ? "py-2 text-[13px]" : "py-2.5 text-sm"} rounded-lg transition ${
          ativo ? "bg-white/15 text-white font-semibold" : "text-white/75 hover:bg-white/10 hover:text-white font-medium"
        }`}
      >
        <Icone size={sub ? 15 : 18} style={{ color: item.cor }} />
        {item.label}
      </Link>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--canvas)" }}>
      <InactivityGuard />

      {menuAberto && <div className="fixed inset-0 bg-black/50 z-30 md:hidden" onClick={() => setMenuAberto(false)} />}

      {/* menu lateral — sempre azul, igual ao Smart J.Macedo */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 flex flex-col text-white transition-transform duration-200 md:translate-x-0 ${
          menuAberto ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ background: "linear-gradient(180deg, #0B1A3A 0%, #102E6E 55%, #143F8C 100%)" }}
      >
        <div className="flex items-start justify-between px-5 pt-6 pb-5">
          <Link href="/dashboard" onClick={() => setMenuAberto(false)} className="flex-1 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logos/grupo-jmacedo.png" alt="Grupo J.Macedo Eletrônica" className="h-9 w-auto brightness-0 invert opacity-90" />
            <span className="mt-3.5 flex items-center gap-2.5">
              <span
                className="w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0"
                style={{ background: "linear-gradient(135deg, #1E5BC6, #06B6D4)" }}
              >
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="6.5" />
                  <path d="m20 20-4.2-4.2" />
                  <path className="tg-pulsa" d="M8.5 11h1.2l1-2 1.6 4 1-2h.9" />
                </svg>
              </span>
              <span className="leading-none">
                <span className="block font-extrabold text-[17px] tracking-tight">
                  Triagem <span style={{ color: "#93C5FD" }}>J.Macedo</span>
                </span>
                <span className="block mt-1 text-[9.5px] font-semibold uppercase tracking-[0.2em] text-white/55">Peça certa na 1ª vez</span>
              </span>
            </span>
          </Link>
          <button type="button" onClick={() => setMenuAberto(false)} className="md:hidden shrink-0 ml-2 text-white/70" aria-label="Fechar menu">
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 space-y-1">
          {ITENS_PRINCIPAIS.filter((item) => !item.ver || item.ver(perfil)).map((item) => (
            <LinkMenu key={item.href} item={item} />
          ))}

          {GRUPOS.map((g) => {
            const Icone = g.icone;
            const aberto = abertos[g.id];
            return (
              <div key={g.id} className="pt-1">
                <button
                  type="button"
                  onClick={() => setAbertos((a) => ({ ...a, [g.id]: !a[g.id] }))}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                    aberto ? "bg-white/10 text-white" : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icone size={18} style={{ color: g.cor }} />
                  {g.label}
                  <ChevronDown size={15} className={`ml-auto transition-transform ${aberto ? "rotate-180" : ""}`} />
                </button>
                {aberto && (
                  <div className="mt-1 ml-5 pl-2.5 border-l border-white/15 space-y-1">
                    {g.itens.map((item) => (
                      <LinkMenu key={item.href} item={item} sub />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1">
          <BotaoTema comTexto naBarra />
          <button
            type="button"
            onClick={sair}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-white/70 hover:bg-white/10 hover:text-white transition"
          >
            <LogOut size={17} />
            Sair
          </button>
        </div>
      </aside>

      {/* área principal */}
      <div className="md:pl-64">
        <header
          className="h-16 flex items-center gap-3 px-4 md:px-6 border-b sticky top-0 z-20"
          style={{ background: "var(--surface)", borderColor: "var(--line)" }}
        >
          <button type="button" onClick={() => setMenuAberto(true)} className="md:hidden w-9 h-9 flex items-center justify-center rounded-full border" style={{ color: "var(--muted)", borderColor: "var(--line)" }} aria-label="Abrir menu">
            <Menu size={17} />
          </button>

          <h1 className="text-[15px] font-semibold truncate" style={{ color: "var(--ink)" }}>
            {titulo}
          </h1>

          <div className="flex-1" />

          <div className="hidden sm:flex items-center gap-2.5 pr-1">
            <div className="leading-tight text-right">
              <p className="text-sm font-medium" style={{ color: "var(--ink)" }}>
                {nomeCompleto || "—"}
              </p>
              <p className="text-[11.5px]" style={{ color: "var(--muted)" }}>
                {cargoExibido}
              </p>
            </div>
            <Avatar nome={nomeCompleto} tamanho={36} />
          </div>

          <ColorPickerSistema />
          <BotaoTema />
        </header>

        <main className="px-4 md:px-6 py-6">{children}</main>
      </div>
    </div>
  );
}
