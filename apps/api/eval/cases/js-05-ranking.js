function topVendedores(vendedores, n) {
  return vendedores
    .sort((a, b) => b.vendas - a.vendas)
    .slice(0, n);
}

function mediaDeVendas(vendedores) {
  if (vendedores.length === 0) return 0;
  const total = vendedores.reduce((soma, v) => soma + v.vendas, 0);
  return total / vendedores.length;
}

function ordenadosPorNome(vendedores) {
  return [...vendedores].sort((a, b) => a.nome.localeCompare(b.nome));
}

module.exports = { topVendedores, mediaDeVendas, ordenadosPorNome };
