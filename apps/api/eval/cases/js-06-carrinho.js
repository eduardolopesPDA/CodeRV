const TAXA_ENTREGA = 7.9;

function totalDoCarrinho(itens) {
  let total = 0;
  for (const item of itens) {
    total += item.preco * item.quantidade;
  }
  return total + TAXA_ENTREGA;
}

function freteGratis(total) {
  return total - TAXA_ENTREGA === 100.0;
}

function quaseIguais(a, b) {
  return Math.abs(a - b) < Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b));
}

module.exports = { totalDoCarrinho, freteGratis, quaseIguais };
