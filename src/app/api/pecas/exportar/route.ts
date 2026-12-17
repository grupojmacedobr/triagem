import { NextResponse } from "next/server";
import { exigirPermissao } from "@/lib/api";
import { podeConsultarPecas } from "@/lib/usuarios";
import { completar, type LinhaPecaModelo } from "@/lib/consultaPecas";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Tamanho de cada parte (o banco entrega num pacote só, sem o limite de 1.000 linhas). */
const POR_PARTE = 5000;

/**
 * Base peça x modelo em PARTES, com filtros (SQL 11). A tela chama parte por parte e junta tudo no Excel.
 * GET ?offset=0&unidade=&categoria=&modelo=&codigo=&desde=aaaa-mm-dd&multi=1
 * offset=-1 -> só conta (prévia de quantas linhas virão)
 */
export async function GET(request: Request) {
  const checagem = await exigirPermissao(podeConsultarPecas, "baixar a base de peças");
  if (!checagem.ok) return checagem.resposta;
  const { admin } = checagem;

  const u = new URL(request.url).searchParams;
  const txt = (k: string, max = 60) => String(u.get(k) || "").trim().slice(0, max) || null;
  const desde = /^\d{4}-\d{2}-\d{2}$/.test(String(u.get("desde") || "")) ? u.get("desde") : null;
  const offset = Math.floor(Number(u.get("offset")) || 0);

  const { data, error } = await admin.rpc("exportar_pecas_modelos", {
    p_unidade: txt("unidade", 120),
    p_categoria: txt("categoria", 10),
    p_modelo: txt("modelo")?.toUpperCase().replace(/[%_]/g, "") ?? null,
    p_codigo: txt("codigo")?.toUpperCase().replace(/[%_]/g, "") ?? null,
    p_desde: desde,
    p_multi: u.get("multi") === "1",
    p_offset: Math.max(0, offset),
    p_limite: offset < 0 ? 0 : POR_PARTE,
  });
  if (error) {
    const falta = /exportar_pecas_modelos|does not exist|PGRST202/i.test(error.message);
    return NextResponse.json({ error: falta ? "Falta rodar o SQL 11 (supabase/11_exportar_pecas.sql) no Supabase." : error.message }, { status: 500 });
  }
  const pacote = (data || {}) as { total?: number; linhas?: (Omit<LinhaPecaModelo, "nome" | "tipo"> & { os_filtro: number })[] };
  const linhas = (pacote.linhas ?? []).map((l) => ({ ...completar(l), os_filtro: l.os_filtro }));
  return NextResponse.json({ total: Number(pacote.total) || 0, offset: Math.max(0, offset), porParte: POR_PARTE, linhas });
}
