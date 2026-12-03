"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { BracketsCurly, Code } from "@phosphor-icons/react";
import { CLASSE_SELECT_BASE } from "@/components/common/select-field";
import { TextoComCodigo } from "@/components/common/texto-com-codigo";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const LINGUAGENS = ["c", "cpp", "python", "java", "javascript", "sql", "texto"] as const;
const ROTULO: Record<(typeof LINGUAGENS)[number], string> = {
  c: "C",
  cpp: "C++",
  python: "Python",
  java: "Java",
  javascript: "JavaScript",
  sql: "SQL",
  texto: "Outra",
};

interface Props {
  id: string;
  valor: string;
  aoMudar: (valor: string) => void;
  maxLength: number;
  placeholder?: string;
}

/**
 * Campo de descrição com código no estilo Markdown: botões para inserir um bloco
 * (```linguagem ... ```) ou código no meio do texto (`assim`), e uma aba para visualizar.
 */
export function EditorDescricao({ id, valor, aoMudar, maxLength, placeholder }: Props) {
  const campo = useRef<HTMLTextAreaElement>(null);
  const [aba, setAba] = useState<"escrever" | "visualizar">("escrever");
  const [linguagem, setLinguagem] = useState<(typeof LINGUAGENS)[number]>("c");
  /** Seleção a aplicar depois que o React gravar o texto novo no campo. */
  const selecaoPendente = useRef<[number, number] | null>(null);

  useLayoutEffect(() => {
    const el = campo.current;
    const selecao = selecaoPendente.current;
    if (!el || !selecao) return;
    selecaoPendente.current = null;
    el.focus();
    el.setSelectionRange(selecao[0], selecao[1]);
  }, [valor]);

  /** Envolve o trecho selecionado (ou insere um modelo) e seleciona o miolo para digitar por cima. */
  const inserir = (antes: string, depois: string, modelo: string) => {
    const el = campo.current;
    if (!el) return;
    const inicio = el.selectionStart;
    const fim = el.selectionEnd;
    const selecionado = valor.slice(inicio, fim) || modelo;
    const novo = valor.slice(0, inicio) + antes + selecionado + depois + valor.slice(fim);
    if (novo.length > maxLength) return;
    selecaoPendente.current = [inicio + antes.length, inicio + antes.length + selecionado.length];
    aoMudar(novo);
  };

  /** Os botões não tiram o foco do campo (assim a seleção atual continua valendo). */
  const manterFoco = (event: React.MouseEvent) => event.preventDefault();

  const inserirBloco = () => {
    const comecoDeLinha = campo.current?.selectionStart
      ? valor[(campo.current.selectionStart ?? 1) - 1] === "\n"
      : true;
    const prefixo = comecoDeLinha ? "" : "\n";
    inserir(
      `${prefixo}\`\`\`${linguagem === "texto" ? "" : linguagem}\n`,
      "\n```\n",
      "seu código aqui",
    );
  };

  const abaClasse = (ativa: boolean) =>
    cn(
      "h-9 rounded-none border-b-2 border-transparent px-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground",
      ativa && "border-primary text-primary hover:text-primary",
    );

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border">
        <div className="flex gap-4" role="tablist" aria-label="Modo da descrição">
          <button
            type="button"
            role="tab"
            aria-selected={aba === "escrever"}
            className={abaClasse(aba === "escrever")}
            onClick={() => setAba("escrever")}
          >
            Escrever
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={aba === "visualizar"}
            className={abaClasse(aba === "visualizar")}
            onClick={() => setAba("visualizar")}
          >
            Visualizar
          </button>
        </div>
        {aba === "escrever" && (
          <div className="flex flex-wrap items-center gap-1.5 pb-1.5">
            <label className="sr-only" htmlFor={`${id}-linguagem`}>
              Linguagem do bloco de código
            </label>
            <select
              id={`${id}-linguagem`}
              value={linguagem}
              onChange={(e) => setLinguagem(e.target.value as (typeof LINGUAGENS)[number])}
              className={cn(CLASSE_SELECT_BASE, "h-8 w-auto pr-8 text-xs")}
            >
              {LINGUAGENS.map((l) => (
                <option key={l} value={l}>
                  {ROTULO[l]}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8"
              onMouseDown={manterFoco}
              onClick={inserirBloco}
            >
              <BracketsCurly aria-hidden="true" />
              Bloco de código
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8"
              onMouseDown={manterFoco}
              onClick={() => inserir("`", "`", "codigo")}
            >
              <Code aria-hidden="true" />
              Código no texto
            </Button>
          </div>
        )}
      </div>

      {aba === "escrever" ? (
        <Textarea
          ref={campo}
          id={id}
          required
          maxLength={maxLength}
          value={valor}
          onChange={(event) => aoMudar(event.target.value)}
          className="mt-3 min-h-44 font-normal"
          placeholder={placeholder}
          spellCheck={false}
        />
      ) : (
        <div className="mt-3 min-h-44 rounded-md border border-border bg-card px-3 py-2.5">
          {valor.trim() ? (
            <TextoComCodigo texto={valor} />
          ) : (
            <p className="text-sm text-muted-foreground">Nada para visualizar ainda.</p>
          )}
        </div>
      )}
      <p className="mt-2 flex flex-wrap justify-between gap-2 text-xs font-normal text-muted-foreground">
        <span>
          Código em bloco: <code className="font-mono">```c</code> …{" "}
          <code className="font-mono">```</code>. No meio da frase:{" "}
          <code className="font-mono">`assim`</code>.
        </span>
        <span className="tabular-nums">
          {valor.length}/{maxLength}
        </span>
      </p>
    </div>
  );
}
