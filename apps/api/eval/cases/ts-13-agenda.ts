export function primeiroDiaDoMes(ano: number, mes: number): Date {
  // `mes` vem do formulário: 1 = janeiro, 12 = dezembro
  return new Date(ano, mes, 1);
}

export function ehFimDeSemana(data: Date): boolean {
  const dia = data.getDay();
  return dia === 0 || dia === 6;
}

export function diasNoMes(ano: number, mes: number): number {
  // `mes` também vem como 1-12; o dia 0 do mês seguinte é o último dia deste mês
  return new Date(ano, mes, 0).getDate();
}
