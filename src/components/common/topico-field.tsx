import { useId } from "react";
import { Input } from "@/components/ui/input";
import type { Topico } from "@/domain/types";

/**
 * Campo de tópico digitado. Sugere os tópicos que já existem na disciplina; um nome novo cria o
 * tópico ao enviar (mesmo nome, ignorando maiúsculas e acentos, reaproveita o existente).
 */
export function TopicoField({
  valor,
  aoMudar,
  topicos,
  desativado = false,
  className,
}: {
  valor: string;
  aoMudar: (valor: string) => void;
  topicos: Topico[];
  desativado?: boolean;
  className?: string;
}) {
  const listaId = useId();
  return (
    <label className={`text-sm font-semibold ${className ?? ""}`}>
      Tópico
      <Input
        required
        disabled={desativado}
        maxLength={80}
        list={listaId}
        value={valor}
        onChange={(event) => aoMudar(event.target.value)}
        className="mt-2 h-11 font-normal"
        placeholder="Ex.: Recursão"
        autoComplete="off"
      />
      <datalist id={listaId}>
        {topicos.map((t) => (
          <option key={t.id} value={t.nome} />
        ))}
      </datalist>
    </label>
  );
}
