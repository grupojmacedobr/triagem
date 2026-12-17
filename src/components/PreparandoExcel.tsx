"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Square } from "lucide-react";

/** Andamento da geração da base em Excel (Consulta de Peças). */
export type ProgressoExcel = {
  fase: "baixando" | "montando" | "pronto";
  baixadas: number;
  total: number;
  parte: number;
  partes: number;
  inicio: number; // Date.now() do começo
  tentativa: number; // > 0 = a parte falhou e está tentando de novo
};

const num = (v: number) => (v ?? 0).toLocaleString("pt-BR");
function tempo(seg: number) {
  if (!isFinite(seg) || seg < 0) return "calculando…";
  if (seg < 60) return `${Math.max(1, Math.round(seg))} s`;
  return `${Math.floor(seg / 60)} min ${Math.round(seg % 60)} s`;
}

/**
 * Cartão com ícone animado (planilha recebendo linhas), barra de progresso, parte X de Y,
 * linhas baixadas, tempo restante e botão Parar — para ninguém achar que travou.
 */
export default function PreparandoExcel({ p, onCancelar }: { p: ProgressoExcel; onCancelar: () => void }) {
  // relógio: atualiza o tempo a cada segundo, mesmo entre uma parte e outra
  const [, setTique] = useState(0);
  useEffect(() => {
    if (p.fase === "pronto") return;
    const t = setInterval(() => setTique((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [p.fase]);
  const pct = p.fase === "pronto" ? 100 : p.fase === "montando" ? 97 : p.total ? Math.min(95, (95 * p.baixadas) / p.total) : 2;
  const decorrido = (Date.now() - p.inicio) / 1000;
  const restante = p.baixadas > 0 && p.fase === "baixando" ? (decorrido / p.baixadas) * (p.total - p.baixadas) : NaN;
  const pronto = p.fase === "pronto";

  return (
    <div
      role="status"
      aria-live="polite"
      className="tg-surge rounded-[16px] border-2 p-5 flex gap-5 flex-wrap items-center"
      style={{ background: "var(--surface)", borderColor: pronto ? "var(--ok)" : "var(--accent)" }}
    >
      {/* ícone animado: planilha recebendo linhas */}
      <span className="relative w-[76px] h-[76px] shrink-0 rounded-[18px] flex items-center justify-center" style={{ background: pronto ? "var(--ok-fundo)" : "rgba(30,91,198,.1)" }}>
        {pronto ? (
          <CheckCircle2 size={40} className="tg-pop" style={{ color: "var(--ok-texto)" }} />
        ) : (
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <rect x="6" y="4" width="30" height="40" rx="4" fill="#fff" stroke="#1F7A6C" strokeWidth="2.5" />
            <path d="M6 14h30M18 4v40" stroke="#1F7A6C" strokeWidth="2" opacity=".5" />
            {[0, 1, 2, 3].map((i) => (
              <rect key={i} className="tg-led" x="21" y={18 + i * 6} width="12" height="3" rx="1.5" fill="#3FA796" style={{ animationDelay: `${i * 0.25}s` }} />
            ))}
            {p.fase === "baixando" ? (
              <g className="tg-gota">
                <circle cx="38" cy="36" r="9" fill="#1E5BC6" />
                <path d="M38 31v9M34.5 37l3.5 3.5 3.5-3.5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            ) : (
              <g className="tg-gira" style={{ transformOrigin: "38px 36px" }}>
                <circle cx="38" cy="36" r="9" fill="#1E5BC6" />
                <path d="M38 30.5v3M38 38.5v3M32.5 36h3M40.5 36h3" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
              </g>
            )}
          </svg>
        )}
      </span>

      <div className="flex-[1_1_320px] min-w-0 flex flex-col gap-2">
        <div className="flex justify-between gap-3 flex-wrap items-baseline">
          <p className="font-bold text-[16px]" style={{ color: "var(--ink)" }}>
            {pronto ? "Pronto! O Excel foi baixado." : p.fase === "montando" ? "Juntando as partes e montando o Excel…" : `Baixando a base — parte ${num(p.parte)} de ${num(p.partes)}`}
          </p>
          <span className="text-2xl font-extrabold" style={{ color: pronto ? "var(--ok-texto)" : "var(--accent)" }}>{Math.floor(pct)}%</span>
        </div>
        <div className="h-3.5 rounded-full overflow-hidden" style={{ background: "var(--line)" }}>
          <div
            className="h-full rounded-full transition-all duration-500 relative overflow-hidden"
            style={{ width: `${pct}%`, background: pronto ? "var(--ok)" : "linear-gradient(90deg,#143F8C,#1E5BC6,#06B6D4)" }}
          >
            {!pronto && <span className="tg-onda-card absolute inset-y-0 left-0 w-1/3" style={{ background: "linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent)" }} />}
          </div>
        </div>
        <div className="flex gap-x-5 gap-y-1 flex-wrap text-[13px]" style={{ color: "var(--muted)" }}>
          <span><strong style={{ color: "var(--ink)" }}>{num(p.baixadas)}</strong> de {num(p.total)} linhas</span>
          <span>Tempo: {tempo(decorrido)}</span>
          {p.fase === "baixando" && <span>Falta cerca de {tempo(restante)}</span>}
          {p.tentativa > 0 && <span style={{ color: "var(--aviso-texto)" }}>Conexão lenta — tentando de novo ({p.tentativa}/3)…</span>}
        </div>
        {!pronto && (
          <p className="text-[12px]" style={{ color: "var(--muted)" }}>
            Pode continuar usando a tela. Não feche esta página até terminar — cada parte baixada fica guardada e no fim vira um único arquivo.
          </p>
        )}
      </div>

      {p.fase === "baixando" && (
        <button
          type="button"
          onClick={onCancelar}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] border text-sm font-semibold"
          style={{ background: "var(--surface)", borderColor: "var(--line)", color: "var(--muted)" }}
        >
          <Square size={13} /> Parar
        </button>
      )}
    </div>
  );
}
