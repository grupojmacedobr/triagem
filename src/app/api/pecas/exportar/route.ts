import { NextResponse } from "next/server";
import { exigirPermissao } from "@/lib/api";
import { podeConsultarPecas } from "@/lib/usuarios";
import { CAMPOS_PECAS_MODELOS, completar, daUnidade, faltaSql10, MENSAGEM_SEM_SQL10 } from "@/lib/consultaPecas";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const POR_PAGINA = 4000;

/** Base completa peça x modelo, em páginas (a tela junta tudo e gera o Excel). GET ?pagina=0&unidade= */
export async function GET(request: Request) {
  const checagem = await exigirPermissao(podeConsultarPecas, "baixar a base de peças");
  if (!checagem.ok) return checagem.resposta;
  const { admin } = checagem;

  const url = new URL(request.url);
  const pagina = Math.max(0, Math.floor(Number(url.searchParams.get("pagina")) || 0));
  const unidade = String(url.searchParams.get("unidade") || "").trim();

  const de = pagina * POR_PAGINA;
  const { data, error, count } = await admin
    .from("pecas_modelos")
    .select(CAMPOS_PECAS_MODELOS, { count: pagina === 0 ? "exact" : undefined })
    .order("codigo")
    .order("modelo")
    .range(de, de + POR_PAGINA - 1);
  if (error) return NextResponse.json({ error: faltaSql10(error.message) ? MENSAGEM_SEM_SQL10 : error.message }, { status: 500 });

  const linhas = (data ?? []).map(completar).filter((l) => daUnidade(l, unidade));
  return NextResponse.json({ linhas, fim: (data ?? []).length < POR_PAGINA, total: count ?? null, porPagina: POR_PAGINA });
}
