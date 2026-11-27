"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

/**
 * Alterna entre o tema CLARO (padrão) e o tema AZUL (escuro).
 * 27/11/2026: a escolha NÃO fica guardada — toda vez que o sistema abre, começa no claro.
 */
export default function BotaoTema({ comTexto = false, naBarra = false }: { comTexto?: boolean; naBarra?: boolean }) {
  const [claro, setClaro] = useState(true);

  useEffect(() => {
    setClaro(document.documentElement.classList.contains("light"));
  }, []);

  function alternar() {
    const novo = !claro;
    setClaro(novo);
    document.documentElement.classList.toggle("light", novo);
  }

  const rotulo = claro ? "Tema azul" : "Tema claro";

  if (comTexto) {
    return (
      <button
        type="button"
        onClick={alternar}
        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition ${naBarra ? "text-white/70 hover:bg-white/10 hover:text-white" : "hover:bg-[var(--surface2)]"}`}
        style={naBarra ? undefined : { color: "var(--muted)" }}
      >
        {claro ? <Moon size={17} /> : <Sun size={17} />}
        {rotulo}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={rotulo}
      title={rotulo}
      className="w-9 h-9 flex items-center justify-center rounded-full border transition hover:border-[var(--accent2)]"
      style={{ borderColor: "var(--line)", color: "var(--muted)" }}
    >
      {claro ? <Moon size={16} /> : <Sun size={16} />}
    </button>
  );
}
