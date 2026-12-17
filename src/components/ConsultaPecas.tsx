"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import PreparandoExcel, { type ProgressoExcel } from "@/components/PreparandoExcel";
import { AlertTriangle, Boxes, Building2, Check, ChevronDown, ChevronUp, Copy, Download, FileSpreadsheet, Filter, Info, Loader2, PackageSearch, Search, Smartphone } from "lucide-react";
import { Ico, iconeCategoria, iconePeca } from "@/components/IconesTriagem";
import type { LinhaPecaModelo } from "@/lib/consultaPecas";

/**
 * CONSULTA DE PEÇAS (17/12/2026) — gerentes das operações.
 * "Este part number serve em quais modelos?" e "Quais peças já foram usadas neste modelo?",
 * com a base de TODAS as unidades (OS reparadas da Base GSPN, vinda do robô) e filtro por unidade.
 * Também gera a base completa em Excel.
 */
type Modo = "peca" | "modelo";
type Sugestao = { valor: string; detalhe: string; os: number; n: number };

const num = (v: number) => (v ?? 0).toLocaleString("pt-BR");
const dataBr = (d: string | null) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "—");
const cartao = { background: "var(--surface)", borderColor: "var(--line)" } as const;

export default function ConsultaPecas() {
  const [modo, setModo] = useState<Modo>("peca");
  const [texto, setTexto] = useState("");
  const [unidade, setUnidade] = useState("");
  const [unidades, setUnidades] = useState<{ nome: string; linhas: number | null }[]>([]);
  const [categorias, setCategorias] = useState<{ sigla: string; nome: string; linhas: number }[]>([]);
  const [totalBase, setTotalBase] = useState<number | null>(null);
  // gerar base em Excel (com filtros)
  const [painelExcel, setPainelExcel] = useState(false);
  const [fUnidade, setFUnidade] = useState("");
  const [fCategoria, setFCategoria] = useState("");
  const [fModelo, setFModelo] = useState("");
  const [fCodigo, setFCodigo] = useState("");
  const [fDesde, setFDesde] = useState("");
  const [fMulti, setFMulti] = useState(false);
  const [previa, setPrevia] = useState<{ total: number; carregando: boolean } | null>(null);
  const [progresso, setProgresso] = useState<ProgressoExcel | null>(null);
  const [linhas, setLinhas] = useState<LinhaPecaModelo[] | null>(null);
  const [sugestoes, setSugestoes] = useState<Sugestao[]>([]);
  const [buscado, setBuscado] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);
  const cancelar = useRef(false);

  useEffect(() => {
    fetch("/api/pecas/consulta?unidades=1")
      .then((r) => r.json())
      .then((j) => {
        setUnidades(j.unidades ?? []);
        setCategorias(j.categorias ?? []);
        setTotalBase(j.total ?? null);
      })
      .catch(() => null);
  }, []);

  async function buscar(valor = texto, m: Modo = modo, un = unidade) {
    const q = valor.trim().toUpperCase();
    if (q.length < 2) return;
    setErro(null);
    setCarregando(true);
    setTexto(q);
    try {
      const r = await fetch(`/api/pecas/consulta?modo=${m}&q=${encodeURIComponent(q)}&unidade=${encodeURIComponent(un)}`);
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Erro na consulta.");
      setLinhas(j.linhas);
      setSugestoes(j.sugestoes ?? []);
      setBuscado(q);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setCarregando(false);
    }
  }

  function trocarModo(m: Modo) {
    setModo(m);
    setTexto("");
    setLinhas(null);
    setSugestoes([]);
    setBuscado("");
    setErro(null);
  }

  function copiar(t: string) {
    try { navigator.clipboard.writeText(t); } catch { /* sem área de transferência */ }
    setCopiado(t);
    setTimeout(() => setCopiado((c) => (c === t ? null : c)), 1500);
  }

  const filtrosQs = () =>
    new URLSearchParams({ unidade: fUnidade, categoria: fCategoria, modelo: fModelo.trim(), codigo: fCodigo.trim(), desde: fDesde, multi: fMulti ? "1" : "" }).toString();

  // prévia: quantas linhas o filtro vai trazer
  useEffect(() => {
    if (!painelExcel) return;
    let vivo = true;
    setPrevia((p) => ({ total: p?.total ?? 0, carregando: true }));
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/pecas/exportar?offset=-1&${filtrosQs()}`);
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Erro ao contar.");
        if (vivo) setPrevia({ total: j.total, carregando: false });
      } catch (e) {
        if (vivo) { setPrevia(null); setErro(e instanceof Error ? e.message : String(e)); }
      }
    }, 350);
    return () => { vivo = false; clearTimeout(t); };
  }, [painelExcel, fUnidade, fCategoria, fModelo, fCodigo, fDesde, fMulti]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Baixa a base em partes (o plano gratuito limita cada consulta), guarda cada parte e no fim junta tudo num Excel. */
  async function exportar() {
    setErro(null);
    cancelar.current = false;
    const inicio = Date.now();
    const qs = filtrosQs();
    const guardadas: (LinhaPecaModelo & { os_filtro: number })[] = [];
    let total = previa?.total ?? 0;
    let porParte = 5000;
    setProgresso({ fase: "baixando", baixadas: 0, total, parte: 1, partes: Math.max(1, Math.ceil(total / porParte)), inicio, tentativa: 0 });
    try {
      for (let offset = 0, parte = 1; parte <= 500; parte++) {
        if (cancelar.current) throw new Error("cancelado");
        let j: { total: number; porParte: number; linhas: (LinhaPecaModelo & { os_filtro: number })[] } | null = null;
        for (let tentativa = 1; tentativa <= 4 && !j; tentativa++) {
          try {
            const r = await fetch(`/api/pecas/exportar?offset=${offset}&${qs}`);
            const corpo = await r.json();
            if (!r.ok) throw new Error(corpo.error || `Erro ${r.status}`);
            j = corpo;
          } catch (e) {
            if (tentativa === 4 || /SQL 11/.test(String(e))) throw e;
            setProgresso((p) => (p ? { ...p, tentativa } : p));
            await new Promise((res) => setTimeout(res, 1500 * tentativa)); // espera e tenta de novo
          }
        }
        if (!j) break;
        total = j.total;
        porParte = j.porParte;
        guardadas.push(...j.linhas);
        offset += j.linhas.length;
        setProgresso({ fase: "baixando", baixadas: guardadas.length, total, parte, partes: Math.max(1, Math.ceil(total / porParte)), inicio, tentativa: 0 });
        if (!j.linhas.length || offset >= total) break;
      }
      if (cancelar.current) throw new Error("cancelado");

      setProgresso((p) => (p ? { ...p, fase: "montando" } : p));
      await new Promise((res) => setTimeout(res, 60)); // deixa a tela mostrar "montando"
      const XLSX = await import("xlsx");
      const comUnidade = !!fUnidade;
      const dados = guardadas.map((l) => ({
        "Part number": l.codigo,
        "Peça": l.nome,
        "Tipo de peça": l.tipo,
        "Descrição GSPN": l.descricao ?? "",
        "Modelo": l.modelo,
        "Categoria": l.categoria ?? "",
        ...(comUnidade ? { [`OS (${fUnidade})`]: l.os_filtro } : {}),
        "OS (todas as unidades)": l.os,
        "Unidades (OS)": Object.entries(l.por_unidade ?? {}).sort((a, b) => b[1] - a[1]).map(([u, n]) => `${u} (${n})`).join("; "),
        "Primeiro uso": dataBr(l.primeiro_uso),
        "Último uso": dataBr(l.ultimo_uso),
        "Nº de modelos que usam a peça": l.n_modelos,
        "OS no total (todos os modelos)": l.os_total_peca,
      }));
      const ws = XLSX.utils.json_to_sheet(dados);
      ws["!cols"] = [16, 32, 22, 40, 20, 10, ...(comUnidade ? [12] : []), 12, 50, 12, 12, 14, 14].map((w) => ({ wch: w }));
      ws["!autofilter"] = { ref: ws["!ref"] || "A1" };

      // 2ª aba: 1 linha por peça com a lista de modelos onde serve
      const porPeca = new Map<string, { l: LinhaPecaModelo; modelos: string[]; os: number }>();
      for (const l of guardadas) {
        const x = porPeca.get(l.codigo) ?? { l, modelos: [], os: 0 };
        x.modelos.push(l.modelo);
        x.os += comUnidade ? l.os_filtro : l.os;
        porPeca.set(l.codigo, x);
      }
      const resumo = Array.from(porPeca.values()).sort((a, b) => b.modelos.length - a.modelos.length || b.os - a.os).map((x) => ({
        "Part number": x.l.codigo,
        "Peça": x.l.nome,
        "Descrição GSPN": x.l.descricao ?? "",
        "Categoria": x.l.categoria ?? "",
        "Nº de modelos": x.modelos.length,
        "OS": x.os,
        "Modelos onde foi usada": x.modelos.join(", "),
      }));
      const ws2 = XLSX.utils.json_to_sheet(resumo);
      ws2["!cols"] = [16, 32, 40, 10, 12, 10, 120].map((w) => ({ wch: w }));
      ws2["!autofilter"] = { ref: ws2["!ref"] || "A1" };

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Peças x Modelos");
      XLSX.utils.book_append_sheet(wb, ws2, "Peça e seus modelos");
      const partes = [fUnidade || "todas_unidades", fCategoria, fModelo && `modelo_${fModelo}`, fCodigo && `pn_${fCodigo}`].filter(Boolean).join("_");
      XLSX.writeFile(wb, `Pecas_x_Modelos_${partes.replace(/[^A-Za-z0-9_-]+/g, "_")}_${new Date().toISOString().slice(0, 10)}.xlsx`);
      setProgresso((p) => (p ? { ...p, fase: "pronto", baixadas: guardadas.length } : p));
      setTimeout(() => setProgresso((p) => (p?.fase === "pronto" ? null : p)), 6000);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setProgresso(null);
      if (msg !== "cancelado") setErro(`Não foi possível gerar a base: ${msg}`);
    }
  }

  // resumo do resultado
  const resumo = useMemo(() => {
    if (!linhas?.length) return null;
    const os = linhas.reduce((s, l) => s + l.os, 0);
    const porUnidade = new Map<string, number>();
    for (const l of linhas) for (const [u, n] of Object.entries(l.por_unidade ?? {})) porUnidade.set(u, (porUnidade.get(u) || 0) + n);
    return { os, unidades: Array.from(porUnidade.entries()).sort((a, b) => b[1] - a[1]) };
  }, [linhas]);
  const primeira = linhas?.[0];

  return (
    <div className="max-w-[1180px] mx-auto flex flex-col gap-5">
      {/* cabeçalho */}
      <section className="tg-surge rounded-[14px] border p-5 md:p-6 flex flex-col gap-5" style={cartao}>
        <div className="flex items-center gap-3.5 flex-wrap">
          <span className="tg-flutua w-[52px] h-[52px] rounded-[14px] flex items-center justify-center shrink-0" style={{ background: "rgba(30,91,198,.1)", color: "var(--accent)" }}>
            <PackageSearch size={27} />
          </span>
          <div className="flex-1 min-w-[240px]">
            <h2 className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>Consulta de Peças</h2>
            <p className="text-[14.5px] mt-0.5" style={{ color: "var(--muted)" }}>
              Em quais modelos um part number já foi usado — e quais peças cada modelo usa. Base de todas as unidades (OS reparadas).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPainelExcel((v) => !v)}
            className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] text-white text-sm font-semibold"
            style={{ background: "linear-gradient(135deg,#1F7A6C,#3FA796)" }}
            title="Escolha os filtros e baixe a base peça x modelo em Excel"
          >
            <FileSpreadsheet size={16} /> Gerar base em Excel {painelExcel ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>

        <div className="flex gap-2 flex-wrap">
          {([["peca", "Por part number", Boxes], ["modelo", "Por modelo", Smartphone]] as [Modo, string, typeof Boxes][]).map(([m, rot, Icone]) => (
            <button
              key={m}
              type="button"
              onClick={() => trocarModo(m)}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-[10px] text-[14px] font-semibold transition"
              style={modo === m ? { background: "rgba(30,91,198,.1)", border: "2px solid var(--accent)", color: "var(--accent2)" } : { ...cartao, border: "1px solid var(--line)", color: "var(--muted)" }}
            >
              <Icone size={17} /> {rot}
            </button>
          ))}
        </div>

        <div className="flex gap-3 flex-wrap items-end">
          <div className="flex-[2_1_320px]">
            <label htmlFor="cp-texto" className="block text-[12.5px] font-semibold mb-1.5" style={{ color: "var(--muted)" }}>
              {modo === "peca" ? "Part number (ou parte da descrição, ex.: OPEN CELL)" : "Modelo (SKU)"}
            </label>
            <input
              id="cp-texto"
              value={texto}
              onChange={(e) => setTexto(e.target.value.toUpperCase())}
              onKeyDown={(e) => { if (e.key === "Enter") buscar(); }}
              placeholder={modo === "peca" ? "ex.: BN96-55108A" : "ex.: UN50TU8000GXZD"}
              className="fonte-mono w-full h-[50px] rounded-[10px] border px-3.5 text-[17px] font-semibold outline-none"
              style={{ background: "var(--surface)", borderColor: "var(--accent)", color: "var(--ink)", boxShadow: "0 0 0 3px var(--accent-glow)" }}
            />
          </div>
          <div className="flex-[1_1_220px]">
            <label htmlFor="cp-unidade" className="block text-[12.5px] font-semibold mb-1.5" style={{ color: "var(--muted)" }}>Unidade</label>
            <select
              id="cp-unidade"
              value={unidade}
              onChange={(e) => { setUnidade(e.target.value); if (buscado) buscar(buscado, modo, e.target.value); }}
              className="w-full h-[50px] rounded-[10px] border px-3 text-[14.5px] outline-none"
              style={{ ...cartao, color: "var(--ink)" }}
            >
              <option value="">Todas as unidades</option>
              {unidades.map((u) => <option key={u.nome} value={u.nome}>{u.nome}</option>)}
            </select>
          </div>
          <button
            type="button"
            onClick={() => buscar()}
            disabled={texto.trim().length < 2 || carregando}
            className="inline-flex items-center gap-2 h-[50px] px-6 rounded-[10px] text-white text-[15px] font-bold disabled:opacity-40"
            style={{ background: "linear-gradient(135deg,#143F8C,var(--accent))" }}
          >
            {carregando ? <Loader2 size={17} className="animate-spin" /> : <Search size={17} />} Consultar
          </button>
        </div>

        <p className="text-[12.5px] flex gap-2 items-start rounded-[10px] px-3 py-2.5" style={{ background: "var(--aviso-fundo)", color: "var(--aviso-texto)" }}>
          <Info size={15} className="shrink-0 mt-0.5" />
          Mostra onde a peça <strong>já foi usada</strong> em OS reparadas — não é a tabela oficial de compatibilidade da Samsung. Uma peça pode servir em modelo onde ainda não foi trocada.
        </p>
      </section>

      {painelExcel && (
        <section className="tg-surge rounded-[14px] border p-5 flex flex-col gap-4" style={cartao}>
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: "var(--ok-fundo)", color: "var(--ok-texto)" }}>
              <Filter size={21} />
            </span>
            <div>
              <h3 className="font-bold text-[16.5px]" style={{ color: "var(--ink)" }}>Gerar base em Excel</h3>
              <p className="text-[13px]" style={{ color: "var(--muted)" }}>
                Escolha os filtros (ou deixe em branco para a base inteira{totalBase ? ` — ${num(totalBase)} linhas` : ""}). A base é baixada em partes e juntada num único arquivo.
              </p>
            </div>
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
            <Campo rotulo="Unidade">
              <select value={fUnidade} onChange={(e) => setFUnidade(e.target.value)} className={classeCampo} style={estiloCampo}>
                <option value="">Todas as unidades</option>
                {unidades.map((u) => <option key={u.nome} value={u.nome}>{u.nome}{u.linhas != null ? ` (${num(u.linhas)})` : ""}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Categoria">
              <select value={fCategoria} onChange={(e) => setFCategoria(e.target.value)} className={classeCampo} style={estiloCampo}>
                <option value="">Todas as categorias</option>
                {categorias.map((c) => <option key={c.sigla} value={c.sigla}>{c.sigla} · {c.nome} ({num(c.linhas)})</option>)}
              </select>
            </Campo>
            <Campo rotulo="Modelo começa com">
              <input value={fModelo} onChange={(e) => setFModelo(e.target.value.toUpperCase())} placeholder="ex.: UN50 ou SM-A" className={`${classeCampo} fonte-mono`} style={estiloCampo} />
            </Campo>
            <Campo rotulo="Part number começa com">
              <input value={fCodigo} onChange={(e) => setFCodigo(e.target.value.toUpperCase())} placeholder="ex.: BN96 ou DC97" className={`${classeCampo} fonte-mono`} style={estiloCampo} />
            </Campo>
            <Campo rotulo="Usada a partir de">
              <input type="date" value={fDesde} onChange={(e) => setFDesde(e.target.value)} className={classeCampo} style={estiloCampo} />
            </Campo>
            <label className="flex items-center gap-2.5 text-sm self-end h-11 px-1 cursor-pointer" style={{ color: "var(--ink)" }}>
              <input type="checkbox" checked={fMulti} onChange={(e) => setFMulti(e.target.checked)} className="w-4 h-4 accent-[var(--accent)]" />
              Só peças usadas em 2+ modelos
            </label>
          </div>
          <div className="flex items-center gap-3 flex-wrap justify-between rounded-[10px] px-4 py-3" style={{ background: "var(--canvas)" }}>
            <span className="text-sm" style={{ color: "var(--ink)" }}>
              {previa?.carregando ? (
                <><Loader2 size={14} className="inline animate-spin mr-1.5" />Contando…</>
              ) : previa ? (
                <>Vai baixar <strong>{num(previa.total)}</strong> linhas{previa.total > 5000 ? ` em ${Math.ceil(previa.total / 5000)} partes` : ""}.</>
              ) : "—"}
            </span>
            <button
              type="button"
              onClick={exportar}
              disabled={!!progresso && progresso.fase !== "pronto" || !previa || previa.carregando || previa.total === 0}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-[10px] text-white text-sm font-bold disabled:opacity-40"
              style={{ background: "linear-gradient(135deg,#1F7A6C,#3FA796)" }}
            >
              <Download size={16} /> Baixar Excel
            </button>
          </div>
        </section>
      )}

      {progresso && <PreparandoExcel p={progresso} onCancelar={() => { cancelar.current = true; }} />}

      {erro && (
        <div className="text-sm flex items-start gap-2 rounded-xl border px-4 py-3" style={{ color: "var(--perigo)", borderColor: "rgba(225,97,79,.4)", background: "rgba(225,97,79,.08)" }}>
          <AlertTriangle size={16} className="shrink-0 mt-0.5" /> {erro}
        </div>
      )}

      {/* sugestões */}
      {linhas && linhas.length === 0 && (
        <div className="tg-surge rounded-[14px] border p-5 flex flex-col gap-3" style={cartao}>
          <p className="text-sm font-semibold" style={{ color: "var(--ink)" }}>
            {sugestoes.length ? `Não encontrei "${buscado}" exato. Você quis dizer:` : `Nada encontrado para "${buscado}"${unidade ? ` em ${unidade}` : ""}.`}
          </p>
          {sugestoes.length > 0 && (
            <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
              {sugestoes.map((s) => (
                <button key={s.valor} type="button" onClick={() => buscar(s.valor)} className="tg-cartao text-left rounded-[10px] border px-3.5 py-2.5" style={cartao}>
                  <span className="fonte-mono block font-bold text-sm" style={{ color: "var(--ink)" }}>{s.valor}</span>
                  <span className="block text-[12px] truncate" style={{ color: "var(--muted)" }}>{s.detalhe}</span>
                  <span className="block text-[12px]" style={{ color: "var(--muted)" }}>
                    {num(s.os)} OS{modo === "peca" ? ` · ${num(s.n)} modelos` : ""}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* resultado */}
      {linhas && linhas.length > 0 && primeira && resumo && (
        <>
          <div className="tg-surge rounded-[16px] border-2 p-5 flex gap-5 flex-wrap items-center" style={{ background: "linear-gradient(135deg, var(--surface) 0%, rgba(30,91,198,.06) 140%)", borderColor: "var(--accent)" }}>
            <span className="tg-flutua w-[60px] h-[60px] rounded-[16px] flex items-center justify-center shrink-0" style={{ background: "rgba(30,91,198,.1)", color: "var(--accent)" }}>
              <Ico nome={modo === "peca" ? iconePeca(primeira.tipo) : iconeCategoria(primeira.categoria || "")} tamanho={34} />
            </span>
            <div className="flex-[1_1_320px] min-w-0">
              {modo === "peca" ? (
                <>
                  <button type="button" onClick={() => copiar(primeira.codigo)} className="fonte-mono inline-flex items-center gap-2 text-[22px] font-extrabold" style={{ color: "var(--ink)" }} title="Copiar">
                    {primeira.codigo} {copiado === primeira.codigo ? <Check size={18} className="tg-pop" style={{ color: "var(--ok-texto)" }} /> : <Copy size={17} style={{ color: "var(--muted)" }} />}
                  </button>
                  <p className="text-[17px] font-bold" style={{ color: "var(--ink)" }}>{primeira.nome}</p>
                  <p className="fonte-mono text-[12px]" style={{ color: "var(--muted)" }}>GSPN: {primeira.descricao}</p>
                </>
              ) : (
                <>
                  <p className="fonte-mono text-[22px] font-extrabold" style={{ color: "var(--ink)" }}>{primeira.modelo}</p>
                  <p className="text-[15px] font-semibold" style={{ color: "var(--muted)" }}>{primeira.categoria}</p>
                </>
              )}
            </div>
            <div className="flex gap-3 flex-wrap">
              {[
                [modo === "peca" ? "Modelos" : "Peças diferentes", num(linhas.length)],
                ["OS reparadas", num(resumo.os)],
                ["Unidades", num(resumo.unidades.length)],
              ].map(([rot, val]) => (
                <div key={rot} className="rounded-xl border px-4 py-2.5 min-w-[110px]" style={cartao}>
                  <p className="text-[11.5px] uppercase tracking-wide" style={{ color: "var(--muted)" }}>{rot}</p>
                  <p className="text-xl font-extrabold" style={{ color: "var(--ink)" }}>{val}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="tg-surge2 rounded-[14px] border p-4 flex flex-col gap-3" style={cartao}>
            <span className="flex items-center gap-2 font-bold text-[15px]" style={{ color: "var(--ink)" }}>
              <Building2 size={17} style={{ color: "var(--accent)" }} /> OS por unidade
            </span>
            <div className="grid gap-x-7 gap-y-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
              {resumo.unidades.map(([u, n]) => (
                <div key={u} className="flex flex-col gap-1">
                  <span className="flex justify-between text-[13px]"><span style={{ color: "var(--ink)" }}>{u}</span><span style={{ color: "var(--muted)" }}>{num(n)} OS</span></span>
                  <span className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--line)" }}>
                    <span className="tg-enche block h-full rounded-full" style={{ width: `${Math.max(2, (100 * n) / resumo.unidades[0][1])}%`, background: "linear-gradient(90deg,#143F8C,#4FA3F7)" }} />
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="tg-surge3 rounded-[14px] border overflow-x-auto" style={cartao}>
            <table className="w-full text-sm min-w-[820px]">
              <thead>
                <tr className="text-left" style={{ background: "var(--surface2)", color: "var(--muted)" }}>
                  {modo === "peca" ? (
                    <>
                      <th className="px-4 py-3 font-semibold">Modelo</th>
                      <th className="px-4 py-3 font-semibold">Categoria</th>
                    </>
                  ) : (
                    <>
                      <th className="px-4 py-3 font-semibold">Part number</th>
                      <th className="px-4 py-3 font-semibold">Peça</th>
                    </>
                  )}
                  <th className="px-4 py-3 font-semibold text-right">OS</th>
                  <th className="px-4 py-3 font-semibold">Unidades</th>
                  <th className="px-4 py-3 font-semibold">Último uso</th>
                  {modo === "modelo" && <th className="px-4 py-3 font-semibold text-right" title="Em quantos modelos esta peça já foi usada">Serve em</th>}
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.codigo + l.modelo} className="border-t hover:bg-[var(--surface2)]" style={{ borderColor: "var(--line)" }}>
                    {modo === "peca" ? (
                      <>
                        <td className="px-4 py-2.5">
                          <button type="button" onClick={() => { setModo("modelo"); buscar(l.modelo, "modelo"); }} className="fonte-mono font-semibold hover:underline" style={{ color: "var(--accent)" }} title="Ver todas as peças deste modelo">
                            {l.modelo}
                          </button>
                        </td>
                        <td className="px-4 py-2.5" style={{ color: "var(--muted)" }}>{l.categoria}</td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-2.5">
                          <span className="inline-flex items-center gap-1.5">
                            <button type="button" onClick={() => { setModo("peca"); buscar(l.codigo, "peca"); }} className="fonte-mono font-semibold hover:underline" style={{ color: "var(--accent)" }} title="Ver em quais modelos esta peça foi usada">
                              {l.codigo}
                            </button>
                            <button type="button" onClick={() => copiar(l.codigo)} aria-label="Copiar" style={{ color: "var(--muted)" }}>
                              {copiado === l.codigo ? <Check size={13} style={{ color: "var(--ok-texto)" }} /> : <Copy size={12} />}
                            </button>
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="block font-medium" style={{ color: "var(--ink)" }}>{l.nome}</span>
                          <span className="fonte-mono block text-[11px]" style={{ color: "var(--muted)" }}>{l.descricao}</span>
                        </td>
                      </>
                    )}
                    <td className="px-4 py-2.5 text-right font-semibold" style={{ color: "var(--ink)" }}>{num(l.os)}</td>
                    <td className="px-4 py-2.5 text-[12px]" style={{ color: "var(--muted)" }}>
                      {Object.entries(l.por_unidade ?? {}).sort((a, b) => b[1] - a[1]).map(([u, n]) => `${u} (${n})`).join(" · ")}
                    </td>
                    <td className="px-4 py-2.5 text-[12.5px]" style={{ color: "var(--muted)" }}>{dataBr(l.ultimo_uso)}</td>
                    {modo === "modelo" && (
                      <td className="px-4 py-2.5 text-right">
                        <span className="text-[12px] font-bold rounded-full px-2.5 py-1" style={l.n_modelos > 1 ? { color: "var(--ok-texto)", background: "var(--ok-fundo)" } : { color: "var(--muted)", background: "var(--surface2)" }}>
                          {num(l.n_modelos)} {l.n_modelos === 1 ? "modelo" : "modelos"}
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[12.5px] flex items-center gap-1.5" style={{ color: "var(--muted)" }}>
            <Download size={13} /> Para levar para o Excel, use “Gerar base em Excel” no topo (com filtros).
          </p>
        </>
      )}

      {!linhas && !carregando && (
        <div className="rounded-[14px] border border-dashed p-8 text-center text-sm" style={{ ...cartao, color: "var(--muted)" }}>
          Digite um {modo === "peca" ? "part number" : "modelo"} e clique em <strong>Consultar</strong>.
        </div>
      )}
    </div>
  );
}

const classeCampo = "w-full h-11 rounded-[10px] border px-3 text-[14px] outline-none focus:border-[var(--accent)]";
const estiloCampo = { background: "var(--surface)", borderColor: "var(--line)", color: "var(--ink)" } as const;

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12.5px] font-semibold" style={{ color: "var(--muted)" }}>{rotulo}</span>
      {children}
    </label>
  );
}
