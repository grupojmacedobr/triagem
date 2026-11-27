/**
 * Ícones animados da Triagem (SVG + CSS em globals.css, classes "tg-*").
 * Param "nome": chave do ícone. Quem tem "reduzir movimento" no computador vê o ícone parado.
 */
import { normalizar } from "@/lib/gspn";

type P = { nome: string; tamanho?: number; className?: string };

const base = (t: number) => ({ width: t, height: t, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true });

export function Ico({ nome, tamanho = 28, className = "" }: P) {
  const s = base(tamanho);
  switch (nome) {
    case "tela":
      return (<svg {...s} className={className}><rect x="2" y="4" width="20" height="13" rx="2" /><rect x="4" y="6" width="16" height="9" rx="1" fill="currentColor" stroke="none" opacity=".18" /><path className="tg-varre" d="M5 7h14" stroke="#4FA3F7" strokeWidth="1.3" /><path d="M8 21h8M12 17v4" /></svg>);
    case "escura":
      return (<svg {...s} className={className}><rect x="2" y="4" width="20" height="13" rx="2" /><rect className="tg-pisca-tela" x="4" y="6" width="16" height="9" rx="1" fill="#4FA3F7" stroke="none" /><path d="M8 21h8M12 17v4" /></svg>);
    case "power":
      return (<svg {...s} strokeWidth={2} className={className}><g className="tg-pulsa"><path d="M12 2v9" /><path d="M18.4 6.6a9 9 0 1 1-12.8 0" /></g></svg>);
    case "ciclo":
      return (<svg {...s} strokeWidth={2} className={className}><g className="tg-gira"><path d="M21 12a9 9 0 0 1-15.5 6.3L3 16" /><path d="M3 12a9 9 0 0 1 15.5-6.3L21 8" /><path d="M21 3v5h-5M3 21v-5h5" /></g></svg>);
    case "linhas":
      return (<svg {...s} className={className}><rect x="2" y="4" width="20" height="13" rx="2" /><g className="tg-linhas" stroke="#E1614F"><path d="M8 5v11M12 5v11M15 5v11" /></g><path d="M8 21h8M12 17v4" /></svg>);
    case "trinca":
      return (<svg {...s} className={className}><rect x="2" y="4" width="20" height="13" rx="2" /><path className="tg-desenha" d="M13 4l-2 4 3 2-2 3 1 4" stroke="#E1614F" /><path d="M8 21h8M12 17v4" /></svg>);
    case "som":
      return (<svg {...s} strokeWidth={2} className={className}><path d="M11 5 6 9H2v6h4l5 4z" fill="currentColor" fillOpacity=".15" /><path className="tg-onda" d="M15.5 8.5a5 5 0 0 1 0 7" /><path className="tg-onda2" d="M18.5 5.5a9 9 0 0 1 0 13" /></svg>);
    case "barulho":
      return (<svg {...s} strokeWidth={2} className={className}><g className="tg-tremer"><rect x="5" y="3" width="14" height="18" rx="2" /><circle cx="12" cy="13" r="4" /></g><path className="tg-onda" d="M1.5 9v6" /><path className="tg-onda2" d="M22.5 9v6" /></svg>);
    case "controle":
      return (<svg {...s} className={className}><rect x="8" y="8" width="8" height="14" rx="2" /><circle cx="12" cy="12" r="1.3" /><path d="M10.5 16h3M10.5 18.5h3" /><path className="tg-onda" d="M9 5a4.5 4.5 0 0 1 6 0" /><path className="tg-onda2" d="M7 3a7.5 7.5 0 0 1 10 0" /></svg>);
    case "wifi":
      return (<svg {...s} strokeWidth={2} className={className}><path className="tg-onda2" d="M2 8.8a15 15 0 0 1 20 0" /><path className="tg-onda" d="M5 12.6a10 10 0 0 1 14 0" /><path d="M8.5 16.4a5 5 0 0 1 7 0" /><circle cx="12" cy="20" r="1" fill="currentColor" /></svg>);
    case "carga":
      return (<svg {...s} strokeWidth={2} className={className}><rect x="2" y="7" width="17" height="10" rx="2" /><path d="M22 11v2" /><path className="tg-pulsa" d="m11 9-2 3h3l-2 3" stroke="#F59E0B" /></svg>);
    case "bateria":
      return (<svg {...s} strokeWidth={2} className={className}><rect x="2" y="7" width="17" height="10" rx="2" /><path d="M22 11v2" /><rect className="tg-carrega" x="4" y="9" width="6" height="6" rx="1" fill="#3FA796" stroke="none" /></svg>);
    case "touch":
      return (<svg {...s} className={className}><rect x="6" y="2" width="12" height="20" rx="2" /><circle className="tg-onda" cx="12" cy="11" r="3" /><circle cx="12" cy="11" r="1" fill="currentColor" /></svg>);
    case "agua":
      return (<svg {...s} strokeWidth={2} className={className}><path className="tg-gota" d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" fill="#4FA3F7" fillOpacity=".2" /></svg>);
    case "calor":
      return (<svg {...s} strokeWidth={2} className={className}><path className="tg-flutua" d="M8 14c-2-2 0-4 0-6M12 14c-2-2 0-4 0-6M16 14c-2-2 0-4 0-6" stroke="#E1614F" /><path d="M4 18h16" /></svg>);
    case "frio":
      return (<svg {...s} strokeWidth={2} className={className}><g className="tg-gira-lento"><path d="M12 2v20M4.9 6l14.2 12M4.9 18 19.1 6" /><path d="m9 4 3 2 3-2M9 20l3-2 3 2" /></g></svg>);
    case "porta":
      return (<svg {...s} strokeWidth={2} className={className}><rect x="4" y="11" width="16" height="10" rx="2" /><path className="tg-balanca" d="M8 11V7a4 4 0 0 1 8 0v4" /><circle cx="12" cy="16" r="1.3" fill="currentColor" /></svg>);
    case "display":
      return (<svg {...s} className={className}><rect x="3" y="5" width="18" height="12" rx="2" /><text className="tg-led" x="12" y="14" textAnchor="middle" fontSize="7" fontWeight="700" fill="#E1614F" stroke="none">E1</text><path d="M8 21h8" /></svg>);
    case "lanterna":
      return (<svg {...s} strokeWidth={2} className={className}><path d="M3 15l4-4 6 6-4 4z" /><path d="m7 11 3-3 6 6-3 3" /><path className="tg-feixe" d="M14 8l6-6M16 10l6-3M12 6l3-5" stroke="#F59E0B" /></svg>);
    case "led":
      return (<svg {...s} className={className}><rect x="2" y="3" width="20" height="13" rx="2" /><path d="M8 21h8M12 16v5" /><circle className="tg-led" cx="12" cy="14" r="1.4" fill="#E1614F" stroke="none" /></svg>);
    case "relogio":
      return (<svg {...s} strokeWidth={2} className={className}><circle cx="12" cy="12" r="9" /><path className="tg-ponteiro" d="M12 12V6.5" /><path d="M12 12h3.5" /></svg>);
    case "cabo":
      return (<svg {...s} strokeWidth={2} className={className}><g className="tg-flutua"><path d="M9 2v4M15 2v4" /><rect x="6" y="6" width="12" height="6" rx="1" /></g><path d="M12 12v4a4 4 0 0 1-4 4H5" /></svg>);
    case "teste":
      return (<svg {...s} className={className}><rect x="2" y="4" width="20" height="13" rx="2" /><rect x="4" y="6" width="4" height="9" fill="#E1614F" stroke="none" opacity=".8" /><rect x="8" y="6" width="4" height="9" fill="#3FA796" stroke="none" opacity=".8" /><rect x="12" y="6" width="4" height="9" fill="#1E5BC6" stroke="none" opacity=".8" /><rect className="tg-pisca-tela" x="16" y="6" width="4" height="9" fill="#F59E0B" stroke="none" /><path d="M8 21h8M12 17v4" /></svg>);
    case "placa":
      return (<svg {...s} className={className}><rect x="5" y="5" width="14" height="14" rx="2" /><rect x="9" y="9" width="6" height="6" /><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" /><circle className="tg-led" cx="12" cy="12" r="1" fill="#3FA796" stroke="none" /></svg>);
    case "fonte":
      return (<svg {...s} strokeWidth={2} className={className}><path className="tg-pulsa" d="M13 2 4 14h7l-1 8 9-12h-7z" fill="#F59E0B" fillOpacity=".2" /></svg>);
    case "motor":
      return (<svg {...s} className={className}><g className="tg-gira"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></g></svg>);
    case "ventilador":
      return (<svg {...s} className={className}><g className="tg-gira"><circle cx="12" cy="12" r="2" /><path d="M12 10c0-4 1-7 4-7 2 0 2 3-1 5M14 12c4 0 7 1 7 4 0 2-3 2-5-1M12 14c0 4-1 7-4 7-2 0-2-3 1-5M10 12c-4 0-7-1-7-4 0-2 3-2 5 1" /></g></svg>);
    case "tv":
      return (<svg {...s} className={className}><rect x="2" y="4" width="20" height="13" rx="2" /><rect className="tg-pisca-tela" x="4" y="6" width="16" height="9" rx="1" fill="#4FA3F7" stroke="none" /><path d="M8 21h8M12 17v4" /></svg>);
    case "celular":
      return (<svg {...s} className={className}><rect x="6" y="2" width="12" height="20" rx="2" /><rect className="tg-pisca-tela" x="8" y="4" width="8" height="13" rx="1" fill="#4FA3F7" stroke="none" /><path d="M11 19.5h2" /></svg>);
    case "lavadora":
      return (<svg {...s} className={className}><rect x="3" y="2" width="18" height="20" rx="2" /><path d="M3 7h18M7 4.5h.01M10 4.5h.01" /><circle cx="12" cy="14" r="5" /><path className="tg-gira" d="M9.5 14a2.5 2.5 0 0 1 5 0" stroke="#4FA3F7" /></svg>);
    case "geladeira":
      return (<svg {...s} className={className}><rect x="5" y="2" width="14" height="20" rx="2" /><path d="M5 10h14M8 5v2M8 13v3" /><path className="tg-gira-lento" d="M15 15.5v3M13.7 16.2l2.6 1.6M13.7 17.8l2.6-1.6" stroke="#4FA3F7" /></svg>);
    case "ar":
      return (<svg {...s} className={className}><rect x="2" y="4" width="20" height="8" rx="2" /><path d="M6 9h12" /><path className="tg-onda" d="M7 15v3M12 15v5M17 15v3" stroke="#4FA3F7" /></svg>);
    case "notebook":
      return (<svg {...s} className={className}><rect x="4" y="4" width="16" height="11" rx="1" /><rect className="tg-pisca-tela" x="6" y="6" width="12" height="7" fill="#4FA3F7" stroke="none" /><path d="M2 19h20l-2-4H4z" /></svg>);
    case "pacote":
      return (<svg {...s} className={className}><g className="tg-flutua"><path d="m7.5 4.3 9 5.1M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /><path d="M3.3 7 12 12l8.7-5M12 22V12" /></g></svg>);
    default:
      return (<svg {...s} className={className}><path className="tg-balanca" d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z" /></svg>);
  }
}

/** Ícone pelo NOME do defeito (ex.: "Sem imagem" -> tela; "Não liga" -> botão de ligar). */
export function iconeDefeito(nome: string): string {
  const n = normalizar(nome);
  if (/linha|faixa/.test(n)) return "linhas";
  if (/trinc|quebr|danific|rachad/.test(n)) return "trinca";
  if (/liga e desliga|desligamento|reinici|desliga sozinh/.test(n)) return "ciclo";
  if (/nao liga/.test(n)) return "power";
  if (/mancha|escura|luz de fundo/.test(n)) return "escura";
  if (/imagem|video|tela preta/.test(n)) return "tela";
  if (/controle/.test(n)) return "controle";
  if (/wi ?fi|rede|internet/.test(n)) return "wifi";
  if (/carreg|conector/.test(n)) return "carga";
  if (/bateria/.test(n)) return "bateria";
  if (/touch|toque/.test(n)) return "touch";
  if (/barulho|ruido|centrifug/.test(n)) return "barulho";
  if (/som|audio/.test(n)) return "som";
  if (/drena|vaza|agua|sabao|amaciante|dispensa agua/.test(n)) return "agua";
  if (/seca|aquece|esquenta/.test(n)) return "calor";
  if (/refriger|gela|gelo|frio/.test(n)) return "frio";
  if (/porta|trava/.test(n)) return "porta";
  if (/erro|display|codigo/.test(n)) return "display";
  return "ferramenta";
}

/** Ícone da categoria (sigla). */
export function iconeCategoria(sigla: string): string {
  return ({ DTV: "tv", MON: "tv", HHP: "celular", WSM: "lavadora", DW: "lavadora", REF: "geladeira", ACN: "ar", NPC: "notebook" } as Record<string, string>)[sigla] || "pacote";
}

/** Ícone pelo TIPO de peça. */
export function iconePeca(tipo: string): string {
  const n = normalizar(tipo);
  if (/ilumina|led/.test(n)) return "escura";
  if (/tela|painel|display|lcd/.test(n)) return "tela";
  if (/fonte/.test(n)) return "fonte";
  if (/bateria/.test(n)) return "bateria";
  if (/carga|usb/.test(n)) return "carga";
  if (/placa|modulo|t con/.test(n)) return "placa";
  if (/motor|compressor|rolamento/.test(n)) return "motor";
  if (/ventil|turbina/.test(n)) return "ventilador";
  if (/bomba|valvula|mangueira|vedac|agua/.test(n)) return "agua";
  if (/sensor|termostato/.test(n)) return "led";
  if (/controle/.test(n)) return "controle";
  if (/alto falante|som/.test(n)) return "som";
  if (/porta|trava/.test(n)) return "porta";
  return "pacote";
}
