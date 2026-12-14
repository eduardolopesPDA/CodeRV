interface Tarefa {
  titulo: string;
  concluida: boolean;
  prioridade: number;
}

export function existeUrgente(tarefas: Tarefa[]): boolean {
  let encontrou = false;
  for (const tarefa of tarefas) {
    if (tarefa.prioridade >= 3) {
      encontrou = true;
    }
  }
  return encontrou;
}

export function titulosPendentes(tarefas: Tarefa[]): string[] {
  const pendentes = tarefas.filter((tarefa) => {
    if (tarefa.concluida) {
      return false;
    }
    return true;
  });
  const titulos: string[] = [];
  pendentes.forEach((tarefa) => {
    titulos.push(tarefa.titulo);
  });
  return titulos;
}

export function descricao(tarefa: Tarefa): string {
  let texto = tarefa.titulo;
  if (tarefa.concluida === true) {
    texto = texto + " (feita)";
  }
  return texto;
}
