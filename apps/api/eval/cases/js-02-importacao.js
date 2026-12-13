const { salvarItem, registrarLog } = require("./repositorio");

async function importarItens(itens) {
  if (!Array.isArray(itens) || itens.length === 0) {
    return { importados: 0 };
  }

  itens.forEach(async (item) => {
    await salvarItem(item);
  });

  await registrarLog(`importação de ${itens.length} itens`);
  return { importados: itens.length };
}

function normalizarSku(sku) {
  if (sku == undefined) return "";
  return String(sku).trim().toUpperCase();
}

module.exports = { importarItens, normalizarSku };
