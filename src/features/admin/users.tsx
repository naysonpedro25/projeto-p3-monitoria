import { useMemo, useState } from "react";
import Link from "next/link";
import { DotsThree, UserPlus } from "@phosphor-icons/react";
import { CLASSE_SELECT, Selecao } from "@/components/common/select-field";
import { EmptyState, PageHeader, StatCard } from "@/components/shared-ui";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { normalizar } from "@/domain/format";
import type { CargoUsuario } from "@/domain/types";
import { adminPaths } from "@/lib/views";
import { cn } from "@/lib/utils";
import { cargoDoUsuario, disciplinasDoMonitor } from "@/services/selectors";
import { definirUsuarioAtivo } from "@/actions/admin";
import { useSessaoAtiva } from "@/store/monitoria-store";

type RoleFilter = "todos" | CargoUsuario | "admin";
type StatusFilter = "todos" | "ativo" | "inativo";

/** Painel de administração: lista de usuários, cargos, ativação de contas e acesso de administrador. */
export function UsersView() {
  const { db, usuario: me, executar } = useSessaoAtiva();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("todos");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todos");

  const total = db.usuarios.length;
  const active = db.usuarios.filter((u) => u.ativo).length;
  const monitors = db.usuarios.filter(
    (u) => u.ativo && cargoDoUsuario(db, u.id) === "monitor",
  ).length;
  const admins = db.usuarios.filter((u) => u.ativo && u.admin).length;

  const list = useMemo(() => {
    const term = normalizar(search.trim());
    return [...db.usuarios]
      .filter((u) => !term || normalizar(`${u.nome} ${u.email}`).includes(term))
      .filter((u) => {
        if (roleFilter === "admin") return u.admin;
        return roleFilter === "todos" || cargoDoUsuario(db, u.id) === roleFilter;
      })
      .filter((u) => statusFilter === "todos" || (statusFilter === "ativo") === u.ativo)
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [db, search, roleFilter, statusFilter]);

  return (
    <>
      <PageHeader
        eyebrow="Administração"
        title="Usuários"
        text="Gerencie contas e acessos da central de monitoria."
        action={
          <Button asChild variant="outline">
            <Link href={adminPaths.monitores}>
              <UserPlus aria-hidden="true" />
              Adicionar monitor
            </Link>
          </Button>
        }
      />

      <div className="mb-9 grid divide-y divide-border border-y border-border sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
        <StatCard label="Usuários" value={String(total)} note={`${active} com conta ativa`} />
        <StatCard
          label="Alunos"
          value={String(active - monitors)}
          note="Sem vínculo de monitoria"
        />
        <StatCard label="Monitores" value={String(monitors)} note="Com vínculo ativo" />
        <StatCard label="Administradores" value={String(admins)} note="Com acesso a este painel" />
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_11rem_11rem]">
        <Selecao rotulo="Buscar">
          <Input
            className="mt-2 h-11 font-normal"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nome ou e-mail"
          />
        </Selecao>
        <Selecao rotulo="Cargo">
          <select
            className={CLASSE_SELECT}
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
          >
            <option value="todos">Todos</option>
            <option value="aluno">Aluno</option>
            <option value="monitor">Monitor</option>
            <option value="admin">Administrador</option>
          </select>
        </Selecao>
        <Selecao rotulo="Situação">
          <select
            className={CLASSE_SELECT}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          >
            <option value="todos">Todas</option>
            <option value="ativo">Ativas</option>
            <option value="inativo">Desativadas</option>
          </select>
        </Selecao>
      </div>

      {list.length === 0 ? (
        <EmptyState title="Nenhum usuário encontrado" text="Ajuste a busca ou os filtros." />
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {list.map((u) => {
            const role = cargoDoUsuario(db, u.id);
            const isMe = u.id === me.id;
            return (
              <li
                key={u.id}
                className={cn(
                  "flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between",
                  !u.ativo && "opacity-60",
                )}
              >
                <div className="min-w-0">
                  <p className="font-semibold">
                    {u.nome}
                    {isMe && (
                      <span className="ml-2 text-xs font-normal text-muted-foreground">(você)</span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {u.email}
                    {u.curso ? ` · ${u.curso}` : ""}
                  </p>
                  <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                    {!u.admin && (
                      <span className="rounded-full bg-muted px-2 py-0.5 font-semibold text-foreground">
                        Aluno
                      </span>
                    )}
                    {role === "monitor" && (
                      <span className="rounded-full bg-primary-soft px-2 py-0.5 font-semibold text-primary">
                        Monitor
                      </span>
                    )}
                    {u.admin && (
                      <span className="rounded-full bg-info-soft px-2 py-0.5 font-semibold text-info">
                        Administrador
                      </span>
                    )}
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 font-medium",
                        u.ativo ? "bg-success-soft text-success" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {u.ativo ? "Ativa" : "Desativada"}
                    </span>
                    {role === "monitor" && (
                      <span className="ml-1 text-muted-foreground">
                        {disciplinasDoMonitor(db, u.id)
                          .map((d) => d.nome)
                          .join(", ")}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Mais ações para ${u.nome}`}>
                        <DotsThree size={20} weight="bold" aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        disabled={isMe}
                        onSelect={() =>
                          void executar(
                            () => definirUsuarioAtivo(u.id, !u.ativo),
                            u.ativo
                              ? `Conta de ${u.nome} desativada.`
                              : `Conta de ${u.nome} reativada.`,
                          )
                        }
                      >
                        {u.ativo ? "Desativar conta" : "Reativar conta"}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
