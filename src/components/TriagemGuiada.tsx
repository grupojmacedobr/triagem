"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, ArrowLeft, ArrowRight, Building2, Check, ChevronDown, ChevronUp, ClipboardCheck, Copy, GraduationCap, Lightbulb,
  ListChecks, Loader2, PencilLine, Plus, RotateCcw, Search, Sparkles, TrendingUp, Wrench,
} from "lucide-react";
import { Resultado as DetalhesTecnicos } from "@/components/TriagemPainel";
import { Ico, iconeCategoria, iconeDefeito, iconePeca } from "@/components/IconesTriagem";
import type { KitPecas, NivelBusca, PecaKit, ResultadoTriagem, Solucao } from "@/lib/triagem";

/**
 * TRIAGEM GUIADA (27/11/2026) — feita para quem não é técnico conseguir triar e aprender:
 *  1) Aparelho: modelo (categoria descoberta sozinha) + garantia
 *  2) Defeito: cartões com os defeitos mais comuns DESTE modelo (código IRIS) ou texto livre
 *  3) Confirmar: 1 a 3 perguntas Sim/Não (tabela perguntas_triagem) que podem mudar a peça
 *  4) Peça: cartão "USE ESTA PEÇA" + pedir junto + se não resolver + como confirmar + de onde vem
 * A tela antiga (todas as tabelas) fica em "Detalhes técnicos" e em /triagem/avancada.
 */

type SugModelo = { modelo: string; familia: string; categoria: string; qtd_reparadas: number };
type Sintoma = { codigo: string; os: number; percentual: number; nome: string | null; guia: string | null; generico: boolean };
type Perfil = {
  modelo: string;
  nivel: NivelBusca | null;
  total: number;
  categoria: string | null;
  categoriaNome: string | null;
  unidades: { nome: string; os: number }[];
  sintomas: Sintoma[];
};
type Pergunta = {
  id: number; texto: string; como: string | null; porque: string | null; icone: string | null;
  favorece_sim: string | null; favorece_nao: string | null; aviso_sim: string | null; aviso_nao: string | null;
};
type Resp = "sim" | "nao" | "ns";
type Garantia = "LP" | "OW" | "TODAS";

type PecaRec = { codigo: string; nome: string; tipo: string; descricao: string };
type Recomendacao = {
  pecas: PecaRec[];
  acompanham: PecaKit[];
  os: number;
  base: number;
  percentual: number;
  nivel: NivelBusca | null;
  semTroca: boolean;
  soConsumo: boolean; // só item de consumo (ex.: fita adesiva da tampa) resolveu
  porResposta: boolean; // a resposta de uma pergunta mudou a peça
  soTipo: boolean; // só sabemos o tipo de peça (sem código deste modelo)
  ids: string[];
};

const num = (v: number) => Math.round(v).toLocaleString("pt-BR");
const pct = (v: number) => `${Math.round(v)}%`;
const NIVEL_TXT: Record<NivelBusca, string> = {
  modelo: "deste modelo",
  familia: "da mesma família (outras cores/regiões)",
  serie: "da mesma série (outros tamanhos)",
  categoria: "desta categoria",
};
const cartao = { background: "var(--surface)", borderColor: "var(--line)" } as const;

function confiancaDe(n: number) {
  if (n >= 50) return { rotulo: "Confiança alta", cor: "var(--ok)", texto: "var(--ok-texto)", fundo: "var(--ok-fundo)" };
  if (n >= 20) return { rotulo: "Confiança média", cor: "var(--aviso)", texto: "var(--aviso-texto)", fundo: "var(--aviso-fundo)" };
  return { rotulo: "Amostra pequena", cor: "var(--perigo)", texto: "var(--perigo)", fundo: "rgba(225,97,79,0.12)" };
}

/** Peça principal + alternativas, levando em conta as respostas das perguntas. */
function recomendar(r: ResultadoTriagem, favorecidos: string[]): { principal: Recomendacao | null; alternativas: Recomendacao[] } {
  const deSolucao = (s: Solucao, porResposta = false): Recomendacao => ({
    pecas: s.pecas.map((p) => ({ codigo: p.codigo, nome: p.nome, tipo: p.tipo, descricao: p.descricao })),
    acompanham: s.acompanham,
    os: s.os,
    base: s.base,
    percentual: s.percentual,
    nivel: s.nivel,
    semTroca: s.pecas.length === 0,
    soConsumo: s.soConsumo,
    porResposta,
    soTipo: false,
    ids: s.ids,
  });
  const dePeca = (p: ResultadoTriagem["pecas"][number], porResposta = false): Recomendacao => ({
    pecas: [{ codigo: p.codigo, nome: p.nome, tipo: p.tipo, descricao: p.descricao }],
    acompanham: [],
    os: p.osComPeca,
    base: p.baseOs,
    percentual: p.percentual,
    nivel: p.origem === "defeito-modelo" ? "modelo" : p.origem === "defeito-familia" ? "familia" : r.nivelTipo,
    semTroca: false,
    soConsumo: false,
    porResposta,
    soTipo: false,
    ids: p.ids,
  });
  // sem base do modelo/família: só dá para indicar o TIPO de peça mais trocado (série/categoria)
  const deKitTipo = (k: KitPecas): Recomendacao => ({
    pecas: k.pecas.map((p) => ({ codigo: r.pecas.find((x) => x.tipo === p.tipo && x.codigo)?.codigo ?? "", nome: p.nome, tipo: p.tipo, descricao: p.descricao })),
    acompanham: [],
    os: k.os,
    base: r.kitBase,
    percentual: k.percentual,
    nivel: r.kitNivel,
    semTroca: k.pecas.length === 0,
    soConsumo: false,
    porResposta: false,
    soTipo: true,
    ids: k.ids,
  });

  const solucoes = r.solucoes ?? [];
  const candidatos: Recomendacao[] = solucoes.length
    ? solucoes.map((s) => deSolucao(s))
    : [...(r.kits ?? []).map(deKitTipo), ...r.pecas.filter((p) => p.origem !== "tipo-provavel").map((p) => dePeca(p))];
  if (!candidatos.length && r.tipos.length) {
    const t = r.tipos[0];
    candidatos.push({ pecas: [{ codigo: r.pecas.find((x) => x.tipo === t.tipo)?.codigo ?? "", nome: t.tipo, tipo: t.tipo, descricao: "" }], acompanham: [], os: t.os, base: r.baseTipo, percentual: t.percentual, nivel: r.nivelTipo, semTroca: false, soConsumo: false, porResposta: false, soTipo: true, ids: [] });
  }

  let principal: Recomendacao | null = candidatos[0] ?? null;
  for (const g of favorecidos) {
    const i = candidatos.findIndex((x) => x.pecas.some((p) => p.tipo === g));
    if (i >= 0) { principal = { ...candidatos[i], porResposta: i > 0 }; break; }
    const p = r.pecas.find((x) => x.tipo === g);
    if (p) { principal = dePeca(p, true); break; }
  }
  const chave = (x: Recomendacao) => x.pecas.map((p) => p.codigo || p.tipo).sort().join("|");
  const naPrincipal = new Set((principal?.pecas ?? []).map((p) => p.codigo).filter(Boolean));
  const vistos = new Set(principal ? [chave(principal)] : []);
  const alternativas: Recomendacao[] = [];
  for (const c of candidatos) {
    if (alternativas.length >= 2) break;
    const k = chave(c);
    if (vistos.has(k) || c.semTroca || c.soConsumo) continue;
    if (c.pecas.every((p) => p.codigo && naPrincipal.has(p.codigo))) continue;
    vistos.add(k);
    alternativas.push(c);
  }
  return { principal, alternativas };
}

export default function TriagemGuiada({ listaCategorias }: { listaCategorias: { sigla: string; nome: string }[] }) {
  const [passo, setPasso] = useState(1);
  const [aprender, setAprender] = useState(true);

  // passo 1
  const [modelo, setModelo] = useState("");
  const [sugModelos, setSugModelos] = useState<SugModelo[]>([]);
  const [abrirSug, setAbrirSug] = useState(false);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [lendoPerfil, setLendoPerfil] = useState(false);
  const [garantia, setGarantia] = useState<Garantia>("TODAS");
  const timer = useRef<ReturnType<typeof setTimeout>>();

  // passo 2
  const [textoLivre, setTextoLivre] = useState("");
  const [escolhido, setEscolhido] = useState<{ codigo: string; nome: string } | null>(null);
  const [analisando, setAnalisando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoTriagem | null>(null);

  // passo 3
  const [perguntas, setPerguntas] = useState<Pergunta[]>([]);
  const [respostas, setRespostas] = useState<Record<number, Resp>>({});

  // passo 4
  const [copiado, setCopiado] = useState<string | null>(null);
  const [detalhes, setDetalhes] = useState(false);
  const [osVinculo, setOsVinculo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [msgVinculo, setMsgVinculo] = useState<{ ok: boolean; texto: string } | null>(null);

  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem("triagem-aprender") === "0") setAprender(false);
    } catch {
      // sem localStorage: fica ligado
    }
  }, []);
  function alternarAprender() {
    setAprender((a) => {
      try { localStorage.setItem("triagem-aprender", a ? "0" : "1"); } catch { /* nada */ }
      return !a;
    });
  }

  // sugestões de modelo
  useEffect(() => {
    clearTimeout(timer.current);
    const q = modelo.trim();
    if (q.length < 2 || perfil?.modelo === q.toUpperCase()) {
      setSugModelos([]);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`/api/triagem/modelos?q=${encodeURIComponent(q)}`);
        if (r.ok) setSugModelos((await r.json()).slice(0, 8));
      } catch { /* sem sugestões */ }
    }, 160);
  }, [modelo, perfil?.modelo]);

  async function lerPerfil(params: { modelo?: string; categoria?: string }) {
    setErro(null);
    setLendoPerfil(true);
    setAbrirSug(false);
    try {
      const qs = new URLSearchParams();
      if (params.modelo) qs.set("modelo", params.modelo);
      if (params.categoria) qs.set("categoria", params.categoria);
      const r = await fetch(`/api/triagem/perfil-modelo?${qs}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Erro ao ler o modelo.");
      setPerfil(j);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setLendoPerfil(false);
    }
  }

  async function analisar(defeito: { codigo?: string; nome: string; texto: string }) {
    if (!perfil?.categoria) return;
    setErro(null);
    setAnalisando(true);
    setEscolhido(defeito.codigo ? { codigo: defeito.codigo, nome: defeito.nome } : { codigo: "", nome: defeito.texto });
    setRespostas({});
    setCopiado(null);
    setDetalhes(false);
    setMsgVinculo(null);
    try {
      const r = await fetch("/api/triagem/analisar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modelo: perfil.modelo || "",
          categorias: [perfil.categoria],
          defeito: defeito.texto,
          sintoma: defeito.codigo || undefined,
          garantias: garantia === "TODAS" ? ["LP", "OW"] : [garantia],
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Erro na análise.");
      const res = j as ResultadoTriagem;
      setResultado(res);
      const sintoma = defeito.codigo || res.defeito.codigos[0]?.codigo || "";
      let lista: Pergunta[] = [];
      try {
        const rp = await fetch(`/api/triagem/perguntas?categoria=${perfil.categoria}&sintoma=${encodeURIComponent(sintoma)}`);
        if (rp.ok) lista = await rp.json();
      } catch { /* sem perguntas */ }
      setPerguntas(lista);
      setPasso(lista.length ? 3 : 4);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setAnalisando(false);
    }
  }

  const favorecidos = useMemo(
    () =>
      perguntas
        .map((p) => (respostas[p.id] === "sim" ? p.favorece_sim : respostas[p.id] === "nao" ? p.favorece_nao : null))
        .filter((g): g is string => !!g),
    [perguntas, respostas],
  );
  const avisos = useMemo(
    () =>
      perguntas
        .map((p) => (respostas[p.id] === "sim" ? p.aviso_sim : respostas[p.id] === "nao" ? p.aviso_nao : null))
        .filter((a): a is string => !!a),
    [perguntas, respostas],
  );
  const rec = useMemo(() => (resultado ? recomendar(resultado, favorecidos) : { principal: null, alternativas: [] as Recomendacao[] }), [resultado, favorecidos]);

  function copiar(t: string) {
    try { navigator.clipboard.writeText(t); } catch { /* sem área de transferência */ }
    setCopiado(t);
    setTimeout(() => setCopiado((c) => (c === t ? null : c)), 1800);
  }

  async function vincular() {
    const p = rec.principal;
    if (!p) return;
    setSalvando(true);
    setMsgVinculo(null);
    try {
      const r = await fetch("/api/triagem/registrar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          os: osVinculo,
          modelo: perfil?.modelo,
          categoria: perfil?.categoria,
          sintoma: escolhido?.codigo || resultado?.defeito.codigos[0]?.codigo || null,
          defeito: escolhido?.nome,
          respostas: perguntas.map((q) => ({ pergunta: q.texto, resposta: respostas[q.id] ?? "ns" })),
          codigos: p.pecas.map((x) => x.codigo).filter(Boolean),
          nome: p.pecas.map((x) => x.nome).join(" + "),
          percentual: p.percentual,
          confianca: confiancaDe(p.base).rotulo,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Erro ao salvar.");
      setMsgVinculo({ ok: true, texto: "Triagem salva! Quando a OS fechar, o sistema confere se a peça foi a certa." });
      setOsVinculo("");
    } catch (e) {
      setMsgVinculo({ ok: false, texto: e instanceof Error ? e.message : String(e) });
    } finally {
      setSalvando(false);
    }
  }

  function novaTriagem() {
    setPasso(1);
    setModelo("");
    setPerfil(null);
    setResultado(null);
    setEscolhido(null);
    setTextoLivre("");
    setPerguntas([]);
    setRespostas({});
    setErro(null);
    setMsgVinculo(null);
  }

  const etapas = ["Aparelho", "Defeito", "Confirmar", "Peça"];
  const podeIr = (n: number) => n < passo || (n === 2 && !!perfil?.categoria && perfil.total > 0) || (n === 3 && !!resultado && perguntas.length > 0) || (n === 4 && !!resultado);

  return (
    <div className="max-w-[1140px] mx-auto flex flex-col gap-5">
      {/* topo: etapas + modo aprender */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <nav aria-label="Etapas da triagem" className="flex items-center gap-2 flex-wrap">
            {etapas.map((rot, i) => {
              const n = i + 1;
              const feito = n < passo;
              const atual = n === passo;
              return (
                <span key={rot} className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!podeIr(n) || atual}
                    onClick={() => setPasso(n)}
                    className="flex items-center gap-2.5 py-1 px-1 text-[14.5px] font-semibold disabled:cursor-default"
                    style={{ color: atual ? "var(--ink)" : feito ? "var(--ok-texto)" : "var(--muted)" }}
                  >
                    <span
                      className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-extrabold transition-all"
                      style={
                        atual
                          ? { background: "linear-gradient(135deg,#143F8C,#1E5BC6)", color: "#fff", boxShadow: "0 0 0 5px rgba(30,91,198,.15)" }
                          : feito
                            ? { background: "var(--ok)", color: "#fff" }
                            : { background: "var(--surface)", color: "var(--muted)", border: "1px solid var(--line)" }
                      }
                    >
                      {feito ? <Check size={15} strokeWidth={3} /> : n}
                    </span>
                    {rot}
                  </button>
                  {n < 4 && <span aria-hidden className="w-6 h-0.5 rounded" style={{ background: "var(--line)" }} />}
                </span>
              );
            })}
          </nav>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={alternarAprender}
              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full text-[13px] font-semibold border transition"
              style={aprender ? { background: "var(--aviso-fundo)", borderColor: "#F5C451", color: "var(--aviso-texto)" } : { ...cartao, color: "var(--muted)" }}
              title="Liga/desliga as dicas que explicam cada passo"
            >
              <GraduationCap size={16} className={aprender ? "tg-pulsa" : ""} /> Modo aprender: {aprender ? "ligado" : "desligado"}
            </button>
            <Link href="/triagem/avancada" className="text-[12.5px] underline-offset-4 hover:underline" style={{ color: "var(--muted)" }}>
              Tela avançada
            </Link>
          </div>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--line)" }}>
          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${passo * 25}%`, background: "linear-gradient(90deg,#143F8C,#1E5BC6,#06B6D4)" }} />
        </div>
      </div>

      {erro && (
        <div className="tg-surge text-sm flex items-start gap-2 rounded-xl border px-4 py-3" style={{ color: "var(--perigo)", borderColor: "rgba(225,97,79,.4)", background: "rgba(225,97,79,.08)" }}>
          <AlertTriangle size={16} className="shrink-0 mt-0.5" /> {erro}
        </div>
      )}

      {/* ===================== PASSO 1 ===================== */}
      {passo === 1 && (
        <section className="tg-surge rounded-[14px] border p-5 md:p-6 flex flex-col gap-5" style={cartao}>
          <div className="flex items-center gap-3.5">
            <span className="tg-flutua w-[52px] h-[52px] rounded-[14px] flex items-center justify-center shrink-0" style={{ background: "rgba(30,91,198,.1)", color: "var(--accent)" }}>
              <Search size={26} />
            </span>
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>Qual é o aparelho?</h2>
              <p className="text-[14.5px] mt-0.5" style={{ color: "var(--muted)" }}>Digite ou cole o modelo da etiqueta. A categoria é descoberta sozinha.</p>
            </div>
          </div>

          <div className="flex gap-4 flex-wrap items-end">
            <div className="relative flex-[2_1_300px]">
              <label htmlFor="tg-modelo" className="block text-[12.5px] font-semibold mb-1.5" style={{ color: "var(--muted)" }}>Modelo (SKU)</label>
              <input
                id="tg-modelo"
                value={modelo}
                autoComplete="off"
                onChange={(e) => { setModelo(e.target.value.toUpperCase()); setAbrirSug(true); if (perfil) setPerfil(null); }}
                onKeyDown={(e) => { if (e.key === "Enter" && modelo.trim()) lerPerfil({ modelo: modelo.trim() }); }}
                placeholder="ex.: UN50TU8000GXZD"
                className="fonte-mono w-full h-[50px] rounded-[10px] border px-3.5 text-[17px] font-semibold outline-none"
                style={{ background: "var(--surface)", borderColor: "var(--accent)", color: "var(--ink)", boxShadow: "0 0 0 3px var(--accent-glow)" }}
              />
              {abrirSug && sugModelos.length > 0 && (
                <ul className="absolute z-30 left-0 right-0 mt-1 rounded-xl border shadow-xl overflow-hidden" style={cartao}>
                  {sugModelos.map((s) => (
                    <li key={s.modelo}>
                      <button
                        type="button"
                        onClick={() => { setModelo(s.modelo); lerPerfil({ modelo: s.modelo }); }}
                        className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--surface2)]"
                      >
                        <span className="fonte-mono text-sm font-semibold" style={{ color: "var(--ink)" }}>{s.modelo}</span>
                        <span className="text-xs" style={{ color: "var(--muted)" }}>{s.categoria} · {num(s.qtd_reparadas)} OS reparadas</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex-[1_1_300px]">
              <span className="block text-[12.5px] font-semibold mb-1.5" style={{ color: "var(--muted)" }}>Garantia</span>
              <div className="flex gap-2">
                {([["LP", "LP · Em garantia"], ["OW", "OW · Fora"], ["TODAS", "Não sei"]] as [Garantia, string][]).map(([g, rot]) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGarantia(g)}
                    className="flex-1 h-[50px] rounded-[10px] text-[14px] font-semibold transition"
                    style={garantia === g ? { background: "rgba(30,91,198,.1)", border: "2px solid var(--accent)", color: "var(--accent2)" } : { ...cartao, border: "1px solid var(--line)", color: "var(--muted)" }}
                  >
                    {rot}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {!perfil && (
            <div className="flex gap-3 flex-wrap items-center">
              <button
                type="button"
                disabled={!modelo.trim() || lendoPerfil}
                onClick={() => lerPerfil({ modelo: modelo.trim() })}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-[10px] text-white text-[14.5px] font-semibold disabled:opacity-40"
                style={{ background: "linear-gradient(135deg,#143F8C,var(--accent))" }}
              >
                {lendoPerfil ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />} Buscar modelo
              </button>
              <span className="text-[13px]" style={{ color: "var(--muted)" }}>Não sabe o modelo? Escolha a categoria:</span>
              <div className="flex gap-2 flex-wrap">
                {listaCategorias.filter((c) => c.sigla !== "OUT").map((c) => (
                  <button
                    key={c.sigla}
                    type="button"
                    onClick={() => { setModelo(""); lerPerfil({ categoria: c.sigla }); }}
                    className="tg-cartao inline-flex items-center gap-2 h-10 px-3 rounded-[10px] border text-[13px] font-semibold"
                    style={{ ...cartao, color: "var(--ink)" }}
                  >
                    <span style={{ color: "var(--accent)" }}><Ico nome={iconeCategoria(c.sigla)} tamanho={18} /></span>
                    {c.nome}
                  </button>
                ))}
              </div>
            </div>
          )}

          {perfil && perfil.total === 0 && (
            <div className="tg-surge2 rounded-xl border p-4 flex flex-col gap-3" style={{ background: "var(--aviso-fundo)", borderColor: "#F5C451" }}>
              <p className="text-sm font-semibold" style={{ color: "var(--aviso-texto)" }}>
                Ainda não temos OS reparadas deste modelo na base. Escolha a categoria para usar o histórico da categoria inteira:
              </p>
              <div className="flex gap-2 flex-wrap">
                {listaCategorias.filter((c) => c.sigla !== "OUT").map((c) => (
                  <button key={c.sigla} type="button" onClick={() => lerPerfil({ modelo: perfil.modelo, categoria: c.sigla })}
                    className="tg-cartao inline-flex items-center gap-2 h-10 px-3 rounded-[10px] border text-[13px] font-semibold" style={{ ...cartao, color: "var(--ink)" }}>
                    <span style={{ color: "var(--accent)" }}><Ico nome={iconeCategoria(c.sigla)} tamanho={18} /></span>
                    {c.nome}
                  </button>
                ))}
              </div>
            </div>
          )}

          {perfil && perfil.total > 0 && perfil.categoria && (
            <div className="tg-surge2 relative overflow-hidden flex gap-4 items-center flex-wrap rounded-xl border px-4 py-4" style={{ background: "rgba(30,91,198,.05)", borderColor: "rgba(30,91,198,.25)" }}>
              <span aria-hidden className="tg-onda-card absolute inset-y-0 left-0 w-1/4" style={{ background: "linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent)" }} />
              <span className="relative w-[54px] h-[54px] rounded-[14px] border flex items-center justify-center" style={{ ...cartao, color: "var(--accent)" }}>
                <Ico nome={iconeCategoria(perfil.categoria)} tamanho={30} />
              </span>
              <div className="relative flex-[1_1_260px]">
                <p className="font-bold text-[16.5px]" style={{ color: "var(--ink)" }}>
                  {perfil.categoriaNome || perfil.categoria}{perfil.modelo ? ` · ${perfil.modelo}` : ""}
                </p>
                <p className="text-sm mt-0.5" style={{ color: "var(--muted)" }}>
                  Encontramos <strong style={{ color: "var(--ink)" }}>{num(perfil.total)} OS reparadas</strong> {perfil.nivel ? NIVEL_TXT[perfil.nivel] : ""} em{" "}
                  <strong style={{ color: "var(--ink)" }}>{perfil.unidades.length} {perfil.unidades.length === 1 ? "unidade" : "unidades"}</strong>.
                  {perfil.total >= 50 ? " Ótima base para sugerir a peça." : perfil.total >= 20 ? " Base razoável." : " Base pequena: confirme no diagnóstico."}
                </p>
              </div>
              <span className="relative inline-flex items-center gap-1.5 text-[13px] font-bold rounded-full px-3 py-1.5" style={{ color: "var(--ok-texto)", background: "var(--ok-fundo)" }}>
                <Check size={14} strokeWidth={3} /> Categoria: {perfil.categoria} (automática)
              </span>
            </div>
          )}

          {aprender && (
            <Dica>
              <strong>Aprenda:</strong> LP = dentro da garantia Samsung (a Samsung paga a peça). OW = fora da garantia (o cliente paga peça e mão de obra).
              O modelo fica na etiqueta atrás do aparelho (no celular: Configurações &gt; Sobre o telefone).
            </Dica>
          )}

          <div className="flex justify-end">
            <BotaoPrincipal disabled={!perfil?.categoria || perfil.total === 0} onClick={() => setPasso(2)}>
              Continuar <ArrowRight size={18} className="tg-flutua" />
            </BotaoPrincipal>
          </div>
        </section>
      )}

      {/* ===================== PASSO 2 ===================== */}
      {passo === 2 && perfil && (
        <section className="tg-surge flex flex-col gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>O que o cliente reclama?</h2>
            <p className="text-[14.5px] mt-0.5" style={{ color: "var(--muted)" }}>
              Os defeitos mais comuns <strong style={{ color: "var(--ink)" }}>{perfil.nivel ? NIVEL_TXT[perfil.nivel] : ""}</strong> nas unidades. Toque no que parece com o caso.
            </p>
          </div>

          {analisando ? (
            <div className="rounded-[14px] border p-10 flex flex-col items-center gap-3 text-center" style={cartao}>
              <span className="tg-flutua" style={{ color: "var(--accent)" }}><Ico nome={iconeCategoria(perfil.categoria || "")} tamanho={48} /></span>
              <p className="font-semibold" style={{ color: "var(--ink)" }}><Loader2 size={16} className="inline animate-spin mr-2" />Analisando as OS parecidas…</p>
              <p className="text-sm" style={{ color: "var(--muted)" }}>{escolhido?.nome}</p>
            </div>
          ) : (
            <>
              {perfil.sintomas.length > 0 && (
                <div className="grid gap-3.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                  {perfil.sintomas.map((s, i) => (
                    <button
                      key={s.codigo}
                      type="button"
                      onClick={() => analisar({ codigo: s.codigo, nome: s.nome || s.codigo, texto: s.nome || s.codigo })}
                      className="tg-cartao tg-surge text-left rounded-[14px] border p-4 flex flex-col gap-3"
                      style={{ ...cartao, animationDelay: `${i * 50}ms` }}
                    >
                      <span className="w-14 h-14 rounded-[14px] flex items-center justify-center" style={{ background: "rgba(30,91,198,.1)", color: "var(--accent)" }}>
                        <Ico nome={iconeDefeito(s.nome || "")} tamanho={32} />
                      </span>
                      <span className="text-[16.5px] font-bold leading-snug" style={{ color: "var(--ink)" }}>{s.nome}</span>
                      <span className="flex flex-col gap-1.5 mt-auto">
                        <span className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--line)" }}>
                          <span className="tg-enche block h-full rounded-full" style={{ width: `${Math.max(3, s.percentual)}%`, background: "var(--accent)" }} />
                        </span>
                        <span className="text-[12.5px]" style={{ color: "var(--muted)" }}>{num(s.os)} OS · {pct(s.percentual)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="rounded-xl border border-dashed px-4 py-3.5 flex gap-2.5 items-center flex-wrap" style={cartao}>
                <PencilLine size={19} style={{ color: "var(--muted)" }} />
                <label htmlFor="tg-livre" className="text-sm" style={{ color: "var(--muted)" }}>
                  {perfil.sintomas.length ? "Não achou? Escreva com suas palavras:" : "Descreva o defeito:"}
                </label>
                <input
                  id="tg-livre"
                  value={textoLivre}
                  onChange={(e) => setTextoLivre(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && textoLivre.trim()) analisar({ nome: textoLivre.trim(), texto: textoLivre.trim() }); }}
                  placeholder="ex.: imagem some depois de 10 minutos"
                  className="flex-[1_1_240px] h-11 rounded-[10px] border px-3.5 text-[14.5px] outline-none focus:border-[var(--accent)]"
                  style={{ ...cartao, color: "var(--ink)" }}
                />
                <button
                  type="button"
                  disabled={!textoLivre.trim()}
                  onClick={() => analisar({ nome: textoLivre.trim(), texto: textoLivre.trim() })}
                  className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] text-white text-sm font-semibold disabled:opacity-40"
                  style={{ background: "linear-gradient(135deg,#143F8C,var(--accent))" }}
                >
                  <Search size={15} /> Analisar
                </button>
              </div>

              {aprender && (
                <Dica>
                  <strong>Aprenda:</strong> cada cartão é um <em>defeito padrão</em> do GSPN (código IRIS). Escolhendo o cartão, o sistema junta todas as OS com o
                  mesmo defeito, mesmo que o atendente tenha escrito de outro jeito — por isso o resultado fica mais confiável.
                </Dica>
              )}
              <div>
                <BotaoVoltar onClick={() => setPasso(1)}>Voltar</BotaoVoltar>
              </div>
            </>
          )}
        </section>
      )}

      {/* ===================== PASSO 3 ===================== */}
      {passo === 3 && resultado && (
        <section className="tg-surge flex flex-col gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>
              {perguntas.length === 1 ? "Uma pergunta rápida" : `${perguntas.length === 2 ? "Duas" : "Três"} perguntas rápidas`}
            </h2>
            <p className="text-[14.5px] mt-0.5" style={{ color: "var(--muted)" }}>
              Defeito: <strong style={{ color: "var(--ink)" }}>{escolhido?.nome}</strong>. As respostas ajudam a escolher a peça certa antes de pedir.
            </p>
          </div>
          {perguntas.map((q, i) => (
            <div key={q.id} className="tg-surge2 rounded-[14px] border p-5 flex flex-col gap-3.5" style={cartao}>
              <div className="flex gap-4 items-start">
                <span className="w-[58px] h-[58px] rounded-[14px] flex items-center justify-center shrink-0" style={{ background: "rgba(30,91,198,.1)", color: "var(--accent)" }}>
                  <Ico nome={q.icone || "ferramenta"} tamanho={32} />
                </span>
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-bold tracking-wider" style={{ color: "var(--accent)" }}>PERGUNTA {i + 1}</span>
                  <span className="text-lg font-bold" style={{ color: "var(--ink)" }}>{q.texto}</span>
                  {q.como && <span className="text-sm" style={{ color: "var(--muted)" }}>{q.como}</span>}
                </div>
              </div>
              <div className="flex gap-2.5 flex-wrap md:pl-[74px]">
                {([["sim", "Sim"], ["nao", "Não"], ["ns", "Não sei / não testei"]] as [Resp, string][]).map(([v, rot]) => {
                  const on = respostas[q.id] === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setRespostas((r) => ({ ...r, [q.id]: v }))}
                      className="h-[46px] px-5 rounded-[10px] text-[14.5px] font-semibold border transition active:scale-[.98]"
                      style={on ? { background: "linear-gradient(135deg,#143F8C,var(--accent))", borderColor: "var(--accent)", color: "#fff" } : { ...cartao, color: "var(--ink)" }}
                    >
                      {rot}
                    </button>
                  );
                })}
              </div>
              {aprender && q.porque && (
                <p className="md:ml-[74px] text-[13.5px] rounded-[10px] px-3 py-2.5" style={{ color: "var(--aviso-texto)", background: "var(--aviso-fundo)" }}>
                  Por que perguntamos: {q.porque}
                </p>
              )}
            </div>
          ))}
          <div className="flex justify-between gap-3 flex-wrap">
            <BotaoVoltar onClick={() => setPasso(2)}>Voltar</BotaoVoltar>
            <BotaoPrincipal onClick={() => setPasso(4)}>
              Ver peça recomendada <ArrowRight size={18} className="tg-flutua" />
            </BotaoPrincipal>
          </div>
        </section>
      )}

      {/* ===================== PASSO 4 ===================== */}
      {passo === 4 && resultado && (
        <section className="flex flex-col gap-4">
          <div className="tg-surge flex gap-2 flex-wrap items-center text-[13px]" style={{ color: "var(--muted)" }}>
            {[perfil?.modelo, perfil?.categoria, escolhido?.nome, garantia === "TODAS" ? "LP e OW" : garantia === "LP" ? "LP · Em garantia" : "OW · Fora de garantia",
              ...perguntas.filter((q) => respostas[q.id]).map((q, i) => `Pergunta ${i + 1}: ${respostas[q.id] === "sim" ? "Sim" : respostas[q.id] === "nao" ? "Não" : "Não testado"}`)]
              .filter(Boolean)
              .map((t) => (
                <span key={t} className="rounded-full border px-3 py-1" style={cartao}>{t}</span>
              ))}
          </div>

          {avisos.map((a) => (
            <div key={a} className="tg-surge flex gap-2.5 items-start rounded-xl border px-4 py-3 text-sm font-medium" style={{ background: "var(--aviso-fundo)", borderColor: "#F5C451", color: "var(--aviso-texto)" }}>
              <AlertTriangle size={17} className="shrink-0 mt-0.5" /> {a}
            </div>
          ))}

          {!rec.principal ? (
            <div className="rounded-[14px] border p-6 flex gap-3 items-start" style={cartao}>
              <AlertTriangle size={20} style={{ color: "var(--aviso)" }} className="shrink-0" />
              <div>
                <p className="font-semibold" style={{ color: "var(--ink)" }}>Não encontramos OS reparadas parecidas com esse defeito.</p>
                <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>Volte e escolha outro cartão ou descreva o defeito com outras palavras.</p>
              </div>
            </div>
          ) : (
            <>
              <CartaoPrincipal r={rec.principal} copiar={copiar} copiado={copiado} />

              <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
                <div className="tg-surge2 rounded-[14px] border p-4 flex flex-col gap-3" style={cartao}>
                  <Titulo icone={<Plus size={18} className="tg-pulsa" />} cor="var(--accent)" fundo="rgba(30,91,198,.1)">Pode precisar junto</Titulo>
                  {rec.principal.acompanham.length ? (
                    rec.principal.acompanham.map((p) => (
                      <LinhaPeca key={p.codigo || p.nome} nome={p.nome} codigo={p.codigo} info="costuma ir junto nesta troca" copiar={copiar} copiado={copiado} />
                    ))
                  ) : (
                    <p className="text-sm rounded-[10px] px-3.5 py-3" style={{ background: "var(--canvas)", color: "var(--muted)" }}>
                      Nenhuma peça extra costuma ser pedida junto.
                    </p>
                  )}
                </div>
                <div className="tg-surge3 rounded-[14px] border p-4 flex flex-col gap-3" style={cartao}>
                  <Titulo icone={<RotateCcw size={18} className="tg-gira-lento" />} cor="var(--aviso-texto)" fundo="var(--aviso-fundo)">Se não resolver, a próxima opção é</Titulo>
                  {rec.alternativas.length ? (
                    rec.alternativas.map((a, i) => (
                      <LinhaPeca
                        key={i}
                        posicao={i + 2}
                        nome={a.pecas.map((p) => p.nome).join(" + ")}
                        codigo={a.pecas.map((p) => p.codigo).filter(Boolean).join(" + ")}
                        info={`${num(a.os)} OS · ${pct(a.percentual)}`}
                        copiar={copiar}
                        copiado={copiado}
                      />
                    ))
                  ) : (
                    <p className="text-sm rounded-[10px] px-3.5 py-3" style={{ background: "var(--canvas)", color: "var(--muted)" }}>Não há outra opção frequente para este defeito.</p>
                  )}
                </div>
              </div>

              <GuiaDaPeca r={resultado} tipo={rec.principal.pecas[0]?.tipo || ""} />

              {perfil && perfil.unidades.length > 0 && (
                <div className="tg-surge3 rounded-[14px] border p-4 flex flex-col gap-3.5" style={cartao}>
                  <Titulo icone={<Building2 size={18} />} cor="var(--accent)" fundo="rgba(30,91,198,.1)">
                    De onde vem esta resposta: OS reparadas {perfil.nivel ? NIVEL_TXT[perfil.nivel] : ""} por unidade
                  </Titulo>
                  <div className="grid gap-x-7 gap-y-2.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))" }}>
                    {perfil.unidades.map((u) => (
                      <div key={u.nome} className="flex flex-col gap-1">
                        <span className="flex justify-between text-[13px]">
                          <span style={{ color: "var(--ink)" }}>{u.nome}</span>
                          <span style={{ color: "var(--muted)" }}>{num(u.os)} OS</span>
                        </span>
                        <span className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--line)" }}>
                          <span className="tg-enche block h-full rounded-full" style={{ width: `${Math.max(2, (100 * u.os) / Math.max(1, perfil.unidades[0].os))}%`, background: "linear-gradient(90deg,#143F8C,#4FA3F7)" }} />
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="tg-surge3 rounded-[14px] border p-4 flex gap-3.5 flex-wrap items-center" style={cartao}>
                <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: "var(--ok-fundo)", color: "var(--ok-texto)" }}>
                  <TrendingUp size={22} />
                </span>
                <div className="flex-[1_1_280px] flex flex-col gap-0.5">
                  <label htmlFor="tg-os" className="font-bold text-[15.5px]" style={{ color: "var(--ink)" }}>Vincular à OS (opcional)</label>
                  <span className="text-[13px]" style={{ color: "var(--muted)" }}>
                    Quando a OS fechar, o robô traz a peça usada e o sistema mede sozinho se acertou — e aprende com isso.
                  </span>
                  {msgVinculo && (
                    <span className="text-[13px] font-semibold mt-1" style={{ color: msgVinculo.ok ? "var(--ok-texto)" : "var(--perigo)" }}>{msgVinculo.texto}</span>
                  )}
                </div>
                <input
                  id="tg-os"
                  value={osVinculo}
                  onChange={(e) => setOsVinculo(e.target.value.replace(/\D/g, "").slice(0, 12))}
                  placeholder="Nº da OS (ex.: 4174819460)"
                  className="fonte-mono flex-[0_1_250px] h-[46px] rounded-[10px] border px-3.5 text-[14.5px] outline-none focus:border-[var(--accent)]"
                  style={{ ...cartao, color: "var(--ink)" }}
                />
                <button
                  type="button"
                  disabled={osVinculo.length < 8 || salvando}
                  onClick={vincular}
                  className="inline-flex items-center gap-2 h-[46px] px-4 rounded-[10px] text-white text-[14.5px] font-bold disabled:opacity-40"
                  style={{ background: "linear-gradient(135deg,#1F7A6C,#3FA796)" }}
                >
                  {salvando ? <Loader2 size={16} className="animate-spin" /> : <ClipboardCheck size={16} />} Salvar triagem
                </button>
              </div>
            </>
          )}

          <div className="rounded-[14px] border overflow-hidden" style={cartao}>
            <button type="button" onClick={() => setDetalhes((d) => !d)} className="w-full flex justify-between items-center px-4 py-4 text-[15px] font-bold" style={{ color: "var(--ink)" }}>
              <span className="flex items-center gap-2.5"><Wrench size={18} style={{ color: "var(--muted)" }} /> Detalhes técnicos (para o técnico)</span>
              <span className="flex items-center gap-1 text-[13px] font-medium" style={{ color: "var(--muted)" }}>
                {detalhes ? <>Recolher <ChevronUp size={15} /></> : <>Ver todas as peças, kits e OS <ChevronDown size={15} /></>}
              </span>
            </button>
            {detalhes && (
              <div className="tg-surge px-4 pb-4">
                <DetalhesTecnicos r={resultado} copiar={copiar} copiado={copiado} />
              </div>
            )}
          </div>

          <div className="flex justify-between gap-3 flex-wrap">
            <BotaoVoltar onClick={() => setPasso(perguntas.length ? 3 : 2)}>{perguntas.length ? "Mudar respostas" : "Voltar"}</BotaoVoltar>
            <BotaoPrincipal onClick={novaTriagem}>
              <Sparkles size={17} /> Nova triagem
            </BotaoPrincipal>
          </div>
        </section>
      )}
    </div>
  );
}

/* ---------- peças da tela ---------- */

function GuiaDaPeca({ r, tipo }: { r: ResultadoTriagem; tipo: string }) {
  const g = r.guia?.[tipo];
  const dicaDefeito = r.defeito.codigos[0]?.guia;
  if (!g && !dicaDefeito) return null;
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
      <div className="tg-surge2 rounded-[14px] border p-4 flex gap-3.5" style={cartao}>
        <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: "rgba(30,91,198,.1)", color: "var(--accent)" }}>
          <ListChecks size={22} />
        </span>
        <div className="flex flex-col gap-1.5">
          <span className="font-bold text-[15.5px]" style={{ color: "var(--ink)" }}>Como confirmar antes de pedir</span>
          <span className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>{g?.como_confirmar || dicaDefeito}</span>
        </div>
      </div>
      {(g?.o_que_e || g?.por_que) && (
        <div className="tg-surge3 rounded-[14px] border p-4 flex gap-3.5" style={cartao}>
          <span className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: "var(--aviso-fundo)", color: "var(--aviso-texto)" }}>
            <Lightbulb size={22} className="tg-pulsa" />
          </span>
          <div className="flex flex-col gap-1.5">
            <span className="font-bold text-[15.5px]" style={{ color: "var(--ink)" }}>O que é e por que falha</span>
            <span className="text-sm leading-relaxed" style={{ color: "var(--muted)" }}>{[g?.o_que_e, g?.por_que].filter(Boolean).join(" ")}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function CartaoPrincipal({ r, copiar, copiado }: { r: Recomendacao; copiar: (t: string) => void; copiado: string | null }) {
  const conf = confiancaDe(r.base);
  const corGauge = r.porResposta ? "var(--aviso)" : conf.cor;
  const graus = Math.round(3.6 * Math.min(100, r.percentual));
  const nome = r.semTroca ? "Reparo sem troca de peça" : r.pecas.map((p) => p.nome).join(" + ");
  const codigos = r.pecas.map((p) => p.codigo).filter(Boolean);
  const tipo = r.pecas[0]?.tipo || "";
  const nivelTxt = r.nivel ? NIVEL_TXT[r.nivel] : "";
  const frase = r.semTroca
    ? `Em ${num(r.os)} de ${num(r.base)} OS parecidas ${nivelTxt}, o conserto foi feito sem troca de peça (ajuste, limpeza ou atualização).`
    : r.soConsumo
      ? `Em ${num(r.os)} de ${num(r.base)} OS parecidas ${nivelTxt}, o conserto foi feito só com ${r.pecas.length > 1 ? "estes itens" : "este item"}, sem trocar peça principal.`
      : r.porResposta
      ? `Pela sua resposta, a peça mais provável mudou. ${num(r.os)} OS parecidas ${nivelTxt} foram resolvidas com ${r.pecas.length > 1 ? "estas peças" : "esta peça"}.`
      : `Em ${num(r.os)} de ${num(r.base)} OS parecidas ${nivelTxt}, ${r.pecas.length > 1 ? "estas peças foram trocadas (juntas)" : "esta peça foi trocada"} no conserto.`;

  return (
    <div
      className="tg-surge tg-brilho relative overflow-hidden rounded-[18px] p-5 md:p-6 flex gap-6 flex-wrap items-center"
      style={{ background: "linear-gradient(135deg, var(--surface) 0%, var(--ok-fundo) 140%)", border: "2px solid var(--ok)" }}
    >
      <span aria-hidden className="tg-onda-card absolute inset-y-0 left-0 w-1/5" style={{ background: "linear-gradient(90deg,transparent,rgba(255,255,255,.6),transparent)" }} />
      <div className="tg-pop relative w-[148px] h-[148px] shrink-0 rounded-full flex items-center justify-center" style={{ background: `conic-gradient(${corGauge} ${graus}deg, var(--line) 0)` }}>
        <div className="w-[116px] h-[116px] rounded-full flex flex-col items-center justify-center" style={{ background: "var(--surface)" }}>
          <span className="text-[34px] font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>{pct(r.percentual)}</span>
          <span className="text-[11.5px]" style={{ color: "var(--muted)" }}>das OS parecidas</span>
        </div>
      </div>
      <div className="relative flex-[1_1_360px] min-w-0 flex flex-col gap-3">
        <span className="self-start inline-flex items-center gap-1.5 text-[12.5px] font-extrabold tracking-wider text-white rounded-full px-3.5 py-1.5" style={{ background: "linear-gradient(135deg,#1F7A6C,#3FA796)" }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path className="tg-desenha" d="M20 6 9 17l-5-5" /></svg>
          {r.semTroca ? "SOLUÇÃO MAIS PROVÁVEL" : "USE ESTA PEÇA"}
        </span>
        <div className="flex items-center gap-3.5 flex-wrap">
          <span className="tg-flutua w-[52px] h-[52px] rounded-[14px] flex items-center justify-center" style={{ background: "var(--ok-fundo)", color: "var(--ok-texto)" }}>
            <Ico nome={r.semTroca ? "ferramenta" : iconePeca(tipo)} tamanho={30} />
          </span>
          <div className="min-w-0">
            <p className="text-[26px] font-extrabold leading-tight tracking-tight" style={{ color: "var(--ink)" }}>{nome}</p>
            {!r.semTroca && (
              <>
              <p className="text-[13px]" style={{ color: "var(--muted)" }}>
                {r.pecas.map((p) => p.tipo).filter((t, i, a) => a.indexOf(t) === i).join(" · ")}
              </p>
              {r.pecas.some((p) => p.descricao) && (
                <p className="fonte-mono text-[11.5px] mt-0.5" style={{ color: "var(--muted)" }} title="Descrição da peça no GSPN">
                  GSPN: {r.pecas.map((p) => p.descricao).filter(Boolean).join(" · ")}
                </p>
              )}
              </>
            )}
          </div>
        </div>
        {codigos.length > 0 && (
          <div className="flex items-center gap-2.5 flex-wrap">
            {codigos.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => copiar(c)}
                className="fonte-mono inline-flex items-center gap-2.5 h-12 px-4 rounded-[10px] border text-[19px] font-bold transition active:scale-[.98]"
                style={{ background: "var(--surface)", borderColor: "var(--ok)", color: "var(--ink)" }}
                title="Copiar código"
              >
                {c}
                {copiado === c ? <Check size={18} strokeWidth={3} className="tg-pop" style={{ color: "var(--ok-texto)" }} /> : <Copy size={18} style={{ color: "var(--ok-texto)" }} />}
              </button>
            ))}
            {codigos.length > 1 && (
              <button type="button" onClick={() => copiar(codigos.join(" "))} className="text-[13px] font-semibold underline underline-offset-4" style={{ color: "var(--ok-texto)" }}>
                {copiado === codigos.join(" ") ? "Copiados!" : "Copiar todos"}
              </button>
            )}
            {codigos.length === 1 && <span className="text-[13.5px] font-semibold" style={{ color: "var(--ok-texto)" }}>{copiado === codigos[0] ? "Copiado!" : "clique para copiar"}</span>}
          </div>
        )}
        {r.soTipo && (
          <p className="text-[13px] font-medium" style={{ color: "var(--aviso-texto)" }}>
            Ainda não há código desta peça para este modelo na base: confirme o código no GSPN.
          </p>
        )}
        <p className="text-[16px] leading-relaxed" style={{ color: "var(--ink)" }}>{frase}</p>
        <div className="flex gap-2 flex-wrap">
          <span className="text-[12.5px] font-bold rounded-full px-3 py-1.5" style={{ color: r.porResposta ? "var(--aviso-texto)" : conf.texto, background: r.porResposta ? "var(--aviso-fundo)" : conf.fundo }}>
            {r.porResposta ? `Confiança média · sua resposta + ${num(r.os)} OS` : `${conf.rotulo} · ${num(r.base)} OS parecidas`}
          </span>
        </div>
      </div>
    </div>
  );
}

function LinhaPeca({ nome, codigo, info, posicao, copiar, copiado }: { nome: string; codigo: string; info: string; posicao?: number; copiar: (t: string) => void; copiado: string | null }) {
  return (
    <div className="flex gap-3 items-center rounded-[10px] px-3.5 py-3" style={{ background: "var(--canvas)" }}>
      {posicao && (
        <span className="w-7 h-7 rounded-full flex items-center justify-center text-[13px] font-extrabold shrink-0" style={{ background: "var(--aviso-fundo)", color: "var(--aviso-texto)" }}>{posicao}</span>
      )}
      <span className="flex-1 min-w-0 flex flex-col">
        <span className="font-semibold text-sm" style={{ color: "var(--ink)" }}>{nome}</span>
        {codigo ? (
          <button type="button" onClick={() => copiar(codigo)} className="fonte-mono self-start text-[12.5px] inline-flex items-center gap-1.5 hover:underline" style={{ color: "var(--muted)" }} title="Copiar código">
            {codigo} {copiado === codigo ? <Check size={12} style={{ color: "var(--ok-texto)" }} /> : <Copy size={11} />}
          </button>
        ) : (
          <span className="text-[12.5px]" style={{ color: "var(--muted)" }}>código: confirme no GSPN</span>
        )}
      </span>
      <span className="text-[12.5px] text-right shrink-0" style={{ color: "var(--muted)" }}>{info}</span>
    </div>
  );
}

function Titulo({ icone, cor, fundo, children }: { icone: React.ReactNode; cor: string; fundo: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-2.5 font-bold text-[15.5px]" style={{ color: "var(--ink)" }}>
      <span className="w-[34px] h-[34px] rounded-[10px] flex items-center justify-center shrink-0" style={{ background: fundo, color: cor }}>{icone}</span>
      {children}
    </span>
  );
}

function Dica({ children }: { children: React.ReactNode }) {
  return (
    <div className="tg-surge3 flex gap-3 rounded-xl border border-dashed px-4 py-3.5 text-sm" style={{ background: "var(--aviso-fundo)", borderColor: "#F5C451", color: "var(--aviso-texto)" }}>
      <Lightbulb size={20} className="tg-pulsa shrink-0" />
      <span>{children}</span>
    </div>
  );
}

function BotaoPrincipal({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-2.5 h-[50px] px-6 rounded-[10px] text-white text-[15px] font-bold transition hover:opacity-95 active:scale-[.98] disabled:opacity-40"
      style={{ background: "linear-gradient(135deg,#143F8C,var(--accent))" }}
    >
      {children}
    </button>
  );
}

function BotaoVoltar({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-2 h-12 px-5 rounded-[10px] border text-[14.5px] font-semibold" style={{ ...cartao, color: "var(--ink)" }}>
      <ArrowLeft size={16} /> {children}
    </button>
  );
}
