import { NextResponse } from "next/server";
import { exigirPermissao } from "@/lib/api";
import { podeConsultarPecas } from "@/lib/usuarios";
import { CAMPOS_PECAS_MODELOS, completar, daUnidade, faltaSql10, listarUnidades, MENSAGEM_SEM_SQL10, type LinhaPecaModelo } from "@/lib/consultaPecas";

export const dynamic = "force-dynamic";

/**
 * Consulta de Peças (gerentes).
 * GET ?modo=peca&q=BN96-55108A    -> modelos onde o part number foi usado
 * GET ?modo=modelo&q=UN50TU8000GXZD -> peças usadas no modelo (e em quantos outros modelos cada uma serve)
 * &unidade=MSC RIBEIRÃO PRETO      -> só o que essa unidade usou
 * GET ?unidades=1                  -> lista das unidades (filtro)
 * Se não achar exato, devolve sugestões (código/modelo que começa com o texto, ou descrição que contém).
 */
export async function GET(request: Request) {
  const checagem = await exigirPermissao(podeConsultarPecas, "usar a Consulta de Peças");
  if (!checagem.ok) return checagem.resposta;
  const { admin } = checagem;

  const url = new URL(request.url);
  if (url.searchParams.get("unidades")) {
    // SQL 11: unidades e categorias que existem na base (com nº de linhas); sem ele, só as unidades
    const { data } = await admin.rpc("filtros_pecas_modelos");
    if (data) return NextResponse.json(data);
    return NextResponse.json({ unidades: (await listarUnidades(admin)).map((nome) => ({ nome, linhas: null })), categorias: [], total: null });
  }

  const modo = url.searchParams.get("modo") === "modelo" ? "modelo" : "peca";
  const q = String(url.searchParams.get("q") || "").trim().toUpperCase().replace(/[%_,()*\\]/g, "").slice(0, 60);
  const unidade = String(url.searchParams.get("unidade") || "").trim();
  if (q.length < 2) return NextResponse.json({ modo, q, linhas: [], sugestoes: [] });

  const coluna = modo === "peca" ? "codigo" : "modelo";
  const { data, error } = await admin.from("pecas_modelos").select(CAMPOS_PECAS_MODELOS).eq(coluna, q).order("os", { ascending: false }).limit(2000);
  if (error) return NextResponse.json({ error: faltaSql10(error.message) ? MENSAGEM_SEM_SQL10 : error.message }, { status: 500 });

  const linhas: LinhaPecaModelo[] = (data ?? []).map(completar).filter((l) => daUnidade(l, unidade));
  if (linhas.length || (data ?? []).length) return NextResponse.json({ modo, q, linhas, sugestoes: [] });

  // sem resultado exato: sugestões
  const porInicio = await admin.from("pecas_modelos").select(CAMPOS_PECAS_MODELOS).like(coluna, `${q}%`).order("os_total_peca", { ascending: false }).limit(400);
  let brutas = porInicio.data ?? [];
  if (modo === "peca" && brutas.length < 5 && /[A-Z]{3,}/.test(q)) {
    // procura também pelo nome da peça no GSPN (ex.: "OPEN CELL", "PUMP")
    const porDescricao = await admin.from("pecas_modelos").select(CAMPOS_PECAS_MODELOS).ilike("descricao", `%${q}%`).order("os_total_peca", { ascending: false }).limit(400);
    brutas = [...brutas, ...(porDescricao.data ?? [])];
  }
  const vistos = new Map<string, { valor: string; detalhe: string; os: number; n: number }>();
  for (const b of brutas.map(completar)) {
    const chave = modo === "peca" ? b.codigo : b.modelo;
    const atual = vistos.get(chave);
    if (atual) {
      if (modo === "modelo") { atual.os += b.os; atual.n += 1; }
      continue;
    }
    vistos.set(chave, modo === "peca"
      ? { valor: b.codigo, detalhe: `${b.nome} · ${b.descricao ?? ""}`, os: b.os_total_peca, n: b.n_modelos }
      : { valor: b.modelo, detalhe: b.categoria ?? "", os: b.os, n: 1 });
  }
  const sugestoes = Array.from(vistos.values()).sort((a, b) => b.os - a.os).slice(0, 15);
  return NextResponse.json({ modo, q, linhas: [], sugestoes });
}
