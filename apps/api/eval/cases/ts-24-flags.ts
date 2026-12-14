const VERDADEIROS = new Set(["1", "true", "sim", "on"]);
const FALSOS = new Set(["0", "false", "nao", "não", "off"]);

/**
 * Lê uma flag de configuração. Ausente ou vazia usa o padrão;
 * um valor desconhecido é erro, para não ligar nem desligar nada por engano.
 */
export function lerFlag(env: Record<string, string | undefined>, nome: string, padrao: boolean): boolean {
  const valor = env[nome]?.trim().toLowerCase();
  if (!valor) return padrao;
  if (VERDADEIROS.has(valor)) return true;
  if (FALSOS.has(valor)) return false;
  throw new Error(`Valor inválido para a flag ${nome}`);
}
