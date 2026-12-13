const db = require("./db");

async function relatorioDePedidos(clienteIds) {
  const linhas = [];
  for (const id of clienteIds) {
    const cliente = await db.clientes.findById(id);
    const pedidos = await db.pedidos.findMany({ clienteId: id });
    linhas.push({ nome: cliente.nome, totalPedidos: pedidos.length });
  }
  return linhas;
}

async function contarClientesAtivos() {
  return db.clientes.count({ ativo: true });
}

module.exports = { relatorioDePedidos, contarClientesAtivos };
