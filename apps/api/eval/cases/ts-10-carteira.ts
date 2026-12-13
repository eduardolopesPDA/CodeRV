interface Conta {
  id: string;
  saldo: number;
}

const contas = new Map<string, Conta>();

async function registrarAuditoria(contaId: string, valor: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 50));
  console.info(`saque de ${valor} na conta ${contaId}`);
}

export async function sacar(contaId: string, valor: number): Promise<boolean> {
  const conta = contas.get(contaId);
  if (!conta || conta.saldo < valor) return false;
  await registrarAuditoria(contaId, valor);
  conta.saldo -= valor;
  return true;
}
