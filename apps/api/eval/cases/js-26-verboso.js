function nomesAtivos(usuarios) {
  const nomes = [];
  for (let i = 0; i < usuarios.length; i++) {
    if (usuarios[i].ativo === true) {
      nomes.push(usuarios[i].nome);
    }
  }
  return nomes;
}

function pesoTotal(itens) {
  let total = 0;
  for (const item of itens) {
    total = total + item.peso * item.quantidade;
  }
  return total;
}

function rotuloDoStatus(status) {
  if (status === "pago") {
    return "Pago";
  } else if (status === "pendente") {
    return "Pendente";
  } else if (status === "cancelado") {
    return "Cancelado";
  } else {
    return "Desconhecido";
  }
}

module.exports = { nomesAtivos, pesoTotal, rotuloDoStatus };
