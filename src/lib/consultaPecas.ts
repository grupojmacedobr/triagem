import type { SupabaseClient } from "@supabase/supabase-js";
import { traduzirPeca } from "@/lib/pecas";

/** Linha da base "peça x modelo" (SQL 10, visão pecas_modelos). */
export type LinhaPecaModelo = {
  codigo: string;
  modelo: string;
  descricao: string | null;
  categoria: string | null;
  os: number;
  primeiro_uso: string | null;
  ultimo_uso: string | null;
  por_unidade: Record<string, number> | null;
  n_modelos: number;
  os_total_peca: number;
  /** nome traduzido e tipo da peça (src/lib/pecas.ts) */
  nome: string;
  tipo: string;
};

export const CAMPOS_PECAS_MODELOS = "codigo, modelo, descricao, categoria, os, primeiro_uso, ultimo_uso, por_unidade, n_modelos, os_total_peca";

export const MENSAGEM_SEM_SQL10 = "Falta rodar o SQL 10 (supabase/10_consulta_pecas.sql) no Supabase.";

export function faltaSql10(msg: string | undefined) {
  return !!msg && /pecas_modelos|does not exist|PGRST205|schema cache/i.test(msg);
}

export function completar(l: Omit<LinhaPecaModelo, "nome" | "tipo">): LinhaPecaModelo {
  const t = traduzirPeca(l.descricao || "", l.categoria || "");
  return { ...l, nome: t.nome || t.grupo || "—", tipo: t.grupo || "—" };
}

/** Filtra pela unidade (nome como aparece em por_unidade). */
export function daUnidade(l: { por_unidade: Record<string, number> | null }, unidade: string) {
  return !unidade || !!l.por_unidade?.[unidade];
}

/** Nomes das unidades (para o filtro). */
export async function listarUnidades(admin: SupabaseClient): Promise<string[]> {
  const { data } = await admin.from("gspn_unidades_nome").select("nome").order("nome");
  const nomes: string[] = (data ?? []).map((x: { nome: string }) => String(x.nome || ""));
  return Array.from(new Set(nomes)).filter(Boolean);
}
