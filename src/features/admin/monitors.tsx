import { useState } from "react";
import { CheckCircle, UserPlus, X } from "@phosphor-icons/react";
import { DisciplinasField, alternarId } from "@/components/common/disciplinas-field";
import { EmptyState, PageHeader } from "@/components/shared-ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Disciplina, Id, Usuario } from "@/domain/types";
import { disciplinasDoMonitor, monitoresAtivos } from "@/services/selectors";
import { adicionarMonitor, removerMonitoria } from "@/actions/admin";
import { useSessaoAtiva } from "@/store/monitoria-store";

/** Painel do administrador: dar a monitoria a um aluno pelo e-mail e tirar disciplinas de quem já é monitor. */
export function MonitorsView() {
  const { db, usuario: me, executar, ocupado } = useSessaoAtiva();
  const [email, setEmail] = useState("");
  const [selecionadas, setSelecionadas] = useState<Id[]>([]);
  const [remover, setRemover] = useState<{ usuario: Usuario; disciplina: Disciplina } | null>(null);

  const ativas = db.disciplinas.filter((d) => d.ativa);
  const monitores = monitoresAtivos(db);
  // Só confirma a conta digitada (e-mail exato), para o administrador ver de quem se trata.
  const conta = db.usuarios.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  const jaVinculadas = conta ? disciplinasDoMonitor(db, conta.id).map((d) => d.id) : [];

  const adicionar = async () => {
    const resultado = await executar(
      () => adicionarMonitor(email, selecionadas),
      ({ nome, novas }) =>
        `${nome} agora é monitor(a) de ${novas} disciplina${novas === 1 ? "" : "s"}. Com o mesmo e-mail, escolha "Monitor" ao entrar.`,
    );
    if (resultado) {
      setEmail("");
      setSelecionadas([]);
    }
  };

  const confirmarRemocao = async () => {
    if (!remover) return;
    const alvo = remover;
    setRemover(null);
    await executar(
      () => removerMonitoria(alvo.usuario.id, alvo.disciplina.id),
      `${alvo.usuario.nome} saiu da monitoria de ${alvo.disciplina.nome}.`,
    );
  };

  const ultimaDisciplina =
    remover !== null && disciplinasDoMonitor(db, remover.usuario.id).length === 1;

  return (
    <>
      <PageHeader
        title="Monitores"
        text="Dê a monitoria a um aluno pelo e-mail dele. A conta é a mesma: com esse e-mail a pessoa entra como aluno ou como monitor."
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <form
          className="self-start rounded-lg border border-border bg-card p-5 sm:p-6"
          onSubmit={(event) => {
            event.preventDefault();
            void adicionar();
          }}
        >
          <h2 className="font-display text-lg font-bold">Adicionar monitor</h2>
          <p className="mt-1 text-sm text-muted-foreground">A pessoa precisa ter conta de aluno.</p>

          <label className="mt-5 block text-sm font-semibold" htmlFor="email-monitor">
            E-mail do aluno
          </label>
          <Input
            id="email-monitor"
            type="email"
            required
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@ufal.br"
            className="mt-2 h-11"
          />
          <p className="mt-2 min-h-5 text-xs" aria-live="polite">
            {conta ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-success">
                <CheckCircle aria-hidden="true" weight="fill" />
                {conta.nome}
                {conta.curso ? ` · ${conta.curso}` : ""}
                {!conta.ativo && " · conta desativada"}
              </span>
            ) : (
              email.trim() && (
                <span className="text-muted-foreground">Nenhuma conta com este e-mail ainda.</span>
              )
            )}
          </p>

          <div className="mt-4">
            <DisciplinasField
              disciplinas={ativas}
              selecionadas={selecionadas}
              jaVinculadas={jaVinculadas}
              aoAlternar={(id) => setSelecionadas((l) => alternarId(l, id))}
            />
          </div>

          <Button type="submit" disabled={ocupado} className="mt-5 w-full">
            <UserPlus aria-hidden="true" />
            Adicionar como monitor
          </Button>
        </form>

        <section>
          <h2 className="font-display text-lg font-bold">
            Monitores atuais{" "}
            <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
              {monitores.length}
            </span>
          </h2>
          {monitores.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="Nenhum monitor ainda"
                text="Use o formulário para dar a monitoria a um aluno."
              />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-border border-y border-border">
              {monitores.map((m) => (
                <li key={m.id} className="py-4">
                  <p className="font-semibold">
                    {m.nome}
                    {m.id === me.id && (
                      <span className="ml-2 text-xs font-normal text-muted-foreground">(você)</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">{m.email}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {disciplinasDoMonitor(db, m.id).map((d) => (
                      <span
                        key={d.id}
                        className="inline-flex items-center gap-1 rounded-full bg-primary-soft py-0.5 pl-2.5 pr-1 text-xs font-semibold text-primary"
                      >
                        {d.nome}
                        <button
                          type="button"
                          onClick={() => setRemover({ usuario: m, disciplina: d })}
                          aria-label={`Tirar ${m.nome} da monitoria de ${d.nome}`}
                          className="grid size-5 place-items-center rounded-full transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <X aria-hidden="true" className="size-3" weight="bold" />
                        </button>
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <AlertDialog open={remover !== null} onOpenChange={(open) => !open && setRemover(null)}>
        <AlertDialogContent>
          {remover && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Tirar {remover.usuario.nome} da monitoria de {remover.disciplina.nome}?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  Os chamados abertos dessa disciplina vão para outro monitor e as aulas futuras
                  dela são canceladas.
                  {ultimaDisciplina && " Como é a última disciplina, a conta fica só como aluno."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Manter</AlertDialogCancel>
                <AlertDialogAction
                  className={buttonVariants({ variant: "destructive" })}
                  onClick={() => void confirmarRemocao()}
                >
                  Tirar da monitoria
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
