import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { familiaModelo } from "@/lib/gspn";
import { serieModelo } from "@/lib/triagem";

/**
 * Triagem guiada — passos 1 e 2.
 * GET ?modelo=UN50TU8000GXZD            -> categoria, OS reparadas, unidades e defeitos mais comuns do modelo
 * GET ?categoria=DTV                    -> (modelo desconhecido) defeitos mais comuns da categoria
 * Se o modelo tiver pouca OS, usa a família (outras cores) e depois a série (outras polegadas).
 */
export async function GET(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const url = new URL(request.url);
  const modelo = String(url.searchParams.get("modelo") || "").trim().toUpperCase().slice(0, 40);
  const categoria = String(url.searchParams.get("categoria") || "").trim().toUpperCase();
  const familia = familiaModelo(modelo);

  const { data, error } = await supabase.rpc("triagem_perfil_modelo", {
    p_modelo: modelo || null,
    p_familia: familia || null,
    p_serie: familia ? serieModelo(familia) : null,
    p_categoria: /^[A-Z0-9]{2,6}$/.test(categoria) ? categoria : null,
  });
  if (error) {
    return NextResponse.json({ error: `Erro ao ler o modelo (${error.message}). Confira se o SQL 09 já foi rodado no Supabase.` }, { status: 500 });
  }
  const perfil = (data || {}) as {
    nivel: string | null;
    total: number;
    categoria?: string;
    unidades?: { nome: string; os: number }[];
    sintomas?: { codigo: string; os: number }[];
  };
  const cat = perfil.categoria || categoria || "";
  const codigos = (perfil.sintomas || []).map((s) => s.codigo);

  // nomes dos defeitos (IRIS): cadastrados no SQL 07 ou aprendidos com os textos
  const nomes = new Map<string, { nome: string; guia: string | null }>();
  if (codigos.length && cat) {
    const [sint, aprend] = await Promise.all([
      supabase.from("sintomas_iris").select("codigo, nome, guia").eq("categoria", cat).in("codigo", codigos),
      supabase.from("sintomas_aprendidos").select("codigo, nome_sugerido").eq("categoria", cat).in("codigo", codigos),
    ]);
    for (const r of sint.data ?? []) nomes.set(r.codigo, { nome: r.nome, guia: r.guia });
    for (const r of aprend.data ?? []) if (!nomes.has(r.codigo) && r.nome_sugerido) nomes.set(r.codigo, { nome: r.nome_sugerido, guia: null });
  }
  const total = Number(perfil.total) || 0;
  const somaSint = (perfil.sintomas || []).reduce((s, x) => s + x.os, 0) || 1;
  // códigos genéricos (XX = outros, HLB = código de erro) ficam por último
  const sintomas = (perfil.sintomas || [])
    .map((s) => ({
      codigo: s.codigo,
      os: s.os,
      percentual: (100 * s.os) / somaSint,
      nome: nomes.get(s.codigo)?.nome ?? null,
      guia: nomes.get(s.codigo)?.guia ?? null,
      generico: /XX$|^HLB$/.test(s.codigo),
    }))
    .filter((s) => s.nome && s.os >= 2)
    .sort((a, b) => Number(a.generico) - Number(b.generico) || b.os - a.os)
    .slice(0, 8);

  const { data: cats } = cat ? await supabase.from("categorias").select("sigla, nome").eq("sigla", cat).maybeSingle() : { data: null };

  return NextResponse.json({
    modelo,
    nivel: perfil.nivel,
    total,
    categoria: cat || null,
    categoriaNome: cats?.nome ?? null,
    unidades: perfil.unidades ?? [],
    sintomas,
  });
}
