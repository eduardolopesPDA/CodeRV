export interface Pagina<T> {
  itens: T[];
  pagina: number;
  totalPaginas: number;
}

export function paginar<T>(itens: readonly T[], pagina: number, porPagina: number): Pagina<T> {
  if (!Number.isInteger(porPagina) || porPagina <= 0) {
    throw new RangeError("porPagina deve ser um inteiro positivo");
  }
  const totalPaginas = Math.max(1, Math.ceil(itens.length / porPagina));
  const paginaPedida = Number.isFinite(pagina) ? Math.trunc(pagina) : 1;
  const atual = Math.min(Math.max(1, paginaPedida), totalPaginas);
  const inicio = (atual - 1) * porPagina;
  return {
    itens: itens.slice(inicio, inicio + porPagina),
    pagina: atual,
    totalPaginas,
  };
}
