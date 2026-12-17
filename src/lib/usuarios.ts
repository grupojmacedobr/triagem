export type Perfil = {
  nome: string;
  sobrenome: string;
  cargo: string;
  is_master: boolean;
} | null;

/** Cargos que podem cadastrar, editar, bloquear e resetar senha (além do Administrador). */
export const CARGOS_GESTAO_USUARIOS = ["Gerente", "Diretor"] as const;

export function podeGerenciarUsuarios(perfil: { cargo: string; is_master: boolean } | null): boolean {
  if (!perfil) return false;
  if (perfil.is_master) return true;
  return (CARGOS_GESTAO_USUARIOS as readonly string[]).includes(perfil.cargo);
}

/** Quem pode importar/atualizar a Base GSPN (Configurações). */
export const CARGOS_IMPORTAR_BASE = ["Diretor", "Gerente", "Supervisor"] as const;

export function podeImportarBase(perfil: { cargo: string; is_master: boolean } | null): boolean {
  if (!perfil) return false;
  if (perfil.is_master) return true;
  return (CARGOS_IMPORTAR_BASE as readonly string[]).includes(perfil.cargo);
}

/** Consulta de Peças (part number x modelos): gerentes das operações. */
export const CARGOS_CONSULTA_PECAS = ["Administrador", "Diretor", "Gerente"] as const;

export function podeConsultarPecas(perfil: { cargo: string; is_master: boolean } | null): boolean {
  if (!perfil) return false;
  if (perfil.is_master) return true;
  return (CARGOS_CONSULTA_PECAS as readonly string[]).includes(perfil.cargo);
}
