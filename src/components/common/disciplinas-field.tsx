import { Checkbox } from "@/components/ui/checkbox";
import type { Disciplina, Id } from "@/domain/types";

interface Props {
  disciplinas: Disciplina[];
  selecionadas: Id[];
  aoAlternar: (id: Id) => void;
  /** Disciplinas já vinculadas: aparecem marcadas e travadas. */
  jaVinculadas?: Id[];
  legenda?: string;
}

/** Lista de disciplinas com checkbox, usada para escolher as disciplinas de uma monitoria. */
export function DisciplinasField({
  disciplinas,
  selecionadas,
  aoAlternar,
  jaVinculadas = [],
  legenda = "Disciplinas da monitoria",
}: Props) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{legenda}</legend>
      <div className="divide-y divide-border rounded-lg border border-border bg-card">
        {disciplinas.map((d) => {
          const vinculada = jaVinculadas.includes(d.id);
          return (
            <label
              key={d.id}
              className={
                vinculada
                  ? "flex min-h-12 items-center gap-3 px-3 text-sm text-muted-foreground"
                  : "flex min-h-12 cursor-pointer items-center gap-3 px-3 text-sm transition-colors hover:bg-muted/50"
              }
            >
              <Checkbox
                checked={vinculada || selecionadas.includes(d.id)}
                disabled={vinculada}
                onCheckedChange={() => aoAlternar(d.id)}
              />
              <span>
                <strong className="font-semibold">{d.nome}</strong>
                {d.codigo && <small className="ml-2 text-muted-foreground">{d.codigo}</small>}
                {vinculada && <small className="ml-2">· já é monitor(a)</small>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Alterna um id em uma lista (marcar/desmarcar disciplina). */
export const alternarId = (lista: Id[], id: Id): Id[] =>
  lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id];
