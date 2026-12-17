import AppShell from "@/components/AppShell";
import ConsultaPecas from "@/components/ConsultaPecas";
import { carregarPerfil } from "@/lib/perfil";
import { podeConsultarPecas } from "@/lib/usuarios";

export default async function ConsultaPecasPage() {
  const { perfil } = await carregarPerfil();
  return (
    <AppShell titulo="Consulta de Peças" perfil={perfil}>
      {podeConsultarPecas(perfil) ? (
        <ConsultaPecas />
      ) : (
        <div className="rounded-[14px] border p-6 text-sm" style={{ background: "var(--surface)", borderColor: "var(--line)", color: "var(--muted)" }}>
          A Consulta de Peças é liberada para Gerente, Diretor e Administrador.
        </div>
      )}
    </AppShell>
  );
}
