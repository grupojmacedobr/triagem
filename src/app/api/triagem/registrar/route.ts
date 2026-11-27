import { NextResponse } from "next/server";
import { createAdminClient, createClient, temChaveSecreta } from "@/lib/supabase/server";

/** Guarda a triagem vinculada a uma OS (para medir o acerto quando o robô trouxer a OS fechada). SQL 09. */
export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  if (!temChaveSecreta()) return NextResponse.json({ error: "Falta a chave secreta do Supabase na Vercel." }, { status: 500 });

  const b = await request.json().catch(() => null);
  const os = String(b?.os || "").replace(/\D/g, "");
  if (os.length < 8 || os.length > 12) return NextResponse.json({ error: "Digite o número da OS (só números, ex.: 4174819460)." }, { status: 400 });
  const txt = (v: unknown, n = 200) => (v == null ? null : String(v).slice(0, n));
  const codigos = (Array.isArray(b?.codigos) ? b.codigos : []).map((c: unknown) => String(c).toUpperCase().slice(0, 40)).slice(0, 10);

  const admin = createAdminClient();
  const { error } = await admin.from("triagem_registros").insert({
    criado_por: user.id,
    os,
    modelo: txt(b?.modelo, 40),
    categoria: txt(b?.categoria, 10),
    sintoma: txt(b?.sintoma, 10),
    defeito: txt(b?.defeito, 300),
    respostas: Array.isArray(b?.respostas) ? b.respostas.slice(0, 5) : [],
    sugestao_codigos: codigos,
    sugestao_nome: txt(b?.nome, 200),
    percentual: Number.isFinite(Number(b?.percentual)) ? Number(b.percentual) : null,
    confianca: txt(b?.confianca, 10),
  });
  if (error) {
    const falta = /triagem_registros/.test(error.message);
    return NextResponse.json({ error: falta ? "Falta rodar o SQL 09 no Supabase." : error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
