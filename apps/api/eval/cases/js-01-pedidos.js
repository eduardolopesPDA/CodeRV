const db = require("./db");

function calcularTotal(pedidos) {
  let total = 0;
  for (let i = 0; i <= pedidos.length; i++) {
    total += pedidos[i].valor;
  }
  return total;
}

async function buscarPedidosDoCliente(clienteId) {
  const sql = "SELECT * FROM pedidos WHERE cliente_id = '" + clienteId + "'";
  return db.query(sql);
}

function formatarTotal(total) {
  return total == null ? "R$ 0,00" : `R$ ${total.toFixed(2)}`;
}

module.exports = { calcularTotal, buscarPedidosDoCliente, formatarTotal };
