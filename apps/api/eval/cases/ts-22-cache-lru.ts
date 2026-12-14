/** Cache com limite de itens: ao lotar, sai o usado há mais tempo. */
export class CacheLRU<K, V> {
  private readonly itens = new Map<K, V>();

  constructor(private readonly capacidade: number) {
    if (!Number.isInteger(capacidade) || capacidade < 1) {
      throw new RangeError("capacidade deve ser um inteiro positivo");
    }
  }

  get(chave: K): V | undefined {
    if (!this.itens.has(chave)) return undefined;
    const valor = this.itens.get(chave) as V;
    // Reinserir move a chave para o fim: o Map guarda a ordem de inserção.
    this.itens.delete(chave);
    this.itens.set(chave, valor);
    return valor;
  }

  set(chave: K, valor: V): void {
    this.itens.delete(chave);
    this.itens.set(chave, valor);
    if (this.itens.size > this.capacidade) {
      const maisAntiga = this.itens.keys().next().value as K;
      this.itens.delete(maisAntiga);
    }
  }
}
