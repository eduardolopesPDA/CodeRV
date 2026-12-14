/**
 * Soma o valor dos pedidos por cliente. Valores em centavos (inteiros), nunca float.
 */
export function totalPorCliente(pedidos) {
  const totais = new Map();
  for (const { clienteId, valorCentavos } of pedidos) {
    totais.set(clienteId, (totais.get(clienteId) ?? 0) + valorCentavos);
  }
  return totais;
}

const formatoReal = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Só para exibir: o cálculo continua em centavos inteiros. */
export function formatarCentavos(centavos) {
  return formatoReal.format(centavos / 100);
}
