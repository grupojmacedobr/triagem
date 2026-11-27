import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Perguntas de confirmação do defeito (tabela perguntas_triagem, SQL 09). GET ?categoria=DTV&sintoma=AE1 */
export async function GET(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const url = new URL(request.url);
  const categoria = String(url.searchParams.get("categoria") || "").toUpperCase();
  const sintoma = String(url.searchParams.get("sintoma") || "").toUpperCase();
  if (!/^[A-Z0-9]{2,6}$/.test(categoria)) return NextResponse.json([]);

  const { data, error } = await supabase
    .from("perguntas_triagem")
    .select("id, sintoma, ordem, texto, como, porque, icone, favorece_sim, favorece_nao, aviso_sim, aviso_nao")
    .eq("categoria", categoria)
    .eq("ativo", true)
    .in("sintoma", sintoma ? [sintoma, "*"] : ["*"])
    .order("ordem");
  if (error) return NextResponse.json([]); // sem o SQL 09: segue sem perguntas
  // as do defeito escolhido primeiro; as genéricas (*) só se não houver específicas. Máximo 3.
  const especificas = (data ?? []).filter((p) => p.sintoma !== "*");
  return NextResponse.json((especificas.length ? especificas : data ?? []).slice(0, 3));
}
