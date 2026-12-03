import { Fragment } from "react";
import { cn } from "@/lib/utils";

/**
 * Texto com código no estilo Markdown:
 *   ```linguagem
 *   código em bloco
 *   ```
 * e `código no meio da frase`. O resto é texto comum (quebras de linha preservadas).
 * Monta os elementos React direto (sem HTML vindo do texto), então não há risco de injeção.
 */

type Parte =
  { tipo: "texto"; conteudo: string } | { tipo: "bloco"; linguagem: string; conteudo: string };

const CERCA = /```([\w+#.-]*)[^\S\n]*\n?([\s\S]*?)(?:```|$)/g;

export function separarCodigo(texto: string): Parte[] {
  const partes: Parte[] = [];
  let inicio = 0;
  for (const achado of texto.matchAll(CERCA)) {
    const posicao = achado.index ?? 0;
    if (posicao > inicio) partes.push({ tipo: "texto", conteudo: texto.slice(inicio, posicao) });
    partes.push({
      tipo: "bloco",
      linguagem: achado[1] ?? "",
      conteudo: (achado[2] ?? "").replace(/\n$/, ""),
    });
    inicio = posicao + achado[0].length;
  }
  if (inicio < texto.length) partes.push({ tipo: "texto", conteudo: texto.slice(inicio) });
  return partes;
}

/** Versão curta para listas: troca cada bloco de código por "[código]". */
export function resumoSemCodigo(texto: string): string {
  return separarCodigo(texto)
    .map((p) => (p.tipo === "bloco" ? " [código] " : p.conteudo))
    .join("")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function TextoComInline({ texto }: { texto: string }) {
  const pedacos = texto.split(/(`[^`\n]+`)/g);
  return (
    <>
      {pedacos.map((pedaco, i) =>
        pedaco.length > 2 && pedaco.startsWith("`") && pedaco.endsWith("`") ? (
          <code
            key={i}
            className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground"
          >
            {pedaco.slice(1, -1)}
          </code>
        ) : (
          <Fragment key={i}>{pedaco}</Fragment>
        ),
      )}
    </>
  );
}

export function TextoComCodigo({ texto, className }: { texto: string; className?: string }) {
  return (
    <div className={cn("space-y-3 text-sm leading-relaxed", className)}>
      {separarCodigo(texto).map((parte, i) =>
        parte.tipo === "bloco" ? (
          <figure key={i} className="overflow-hidden rounded-md bg-code">
            {parte.linguagem && (
              <figcaption className="border-b border-white/10 px-4 py-1.5 font-mono text-[0.7rem] uppercase tracking-wide text-code-foreground/70">
                {parte.linguagem}
              </figcaption>
            )}
            <pre className="overflow-x-auto p-4 font-mono text-xs text-code-foreground">
              <code>{parte.conteudo}</code>
            </pre>
          </figure>
        ) : (
          parte.conteudo.trim() && (
            <p key={i} className="whitespace-pre-line">
              <TextoComInline texto={parte.conteudo.replace(/^\n+|\n+$/g, "")} />
            </p>
          )
        ),
      )}
    </div>
  );
}
