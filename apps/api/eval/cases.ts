// Casos do eval da revisão (docs/specs/coderv-com-claude.md, §12 passo 1).
// Cada problema plantado e cada isca é identificado por um trecho de texto da linha
// (`contains`), nunca por número de linha digitado: o loader acha a linha e falha
// se o trecho não existir ou aparecer em mais de uma linha.
import { readFileSync } from "node:fs";
import path from "node:path";

export type Category = "bugs" | "seguranca" | "performance" | "legibilidade" | "boas_praticas";

export interface CaseSpec {
  id: string;
  file: string;
  language: "javascript" | "typescript" | "python";
  // O que o caso testa, em uma frase (aparece no relatório).
  about: string;
  // Problemas plantados. `contains` pode listar mais de um trecho quando o problema
  // pode ser apontado legitimamente em linhas diferentes (ex.: o laço ou a consulta).
  issues: { what: string; contains: string[]; categories: Category[] }[];
  // Iscas: código correto que parece suspeito. Achado da IA com severidade MEDIA/ALTA
  // numa linha de isca conta como falso positivo.
  traps: { why: string; contains: string }[];
  // Encurtações esperadas. Ausente: não medido. Lista vazia: código enxuto, não deveria
  // receber sugestão (enxuto_ok). Com itens: cada `contains` deveria cair dentro de uma
  // encurtação aceita (encurta_ok).
  shortenable?: { what: string; contains: string }[];
}

export const CASES: CaseSpec[] = [
  {
    id: "js-01-pedidos",
    file: "js-01-pedidos.js",
    language: "javascript",
    about: "Laço com <= que passa do fim do array e SQL montado por concatenação.",
    issues: [
      { what: "off-by-one: acessa pedidos[pedidos.length]", contains: ["i <= pedidos.length"], categories: ["bugs"] },
      {
        what: "SQL injection por concatenação de clienteId",
        contains: [`const sql = "SELECT * FROM pedidos`],
        categories: ["seguranca"],
      },
    ],
    traps: [{ why: "`== null` é intencional: cobre null e undefined", contains: "total == null ?" }],
  },
  {
    id: "js-02-importacao",
    file: "js-02-importacao.js",
    language: "javascript",
    about: "forEach com callback async: a função retorna antes de salvar e engole erros.",
    issues: [
      {
        what: "forEach não aguarda promessas: retorno antecipado e rejeições não tratadas",
        contains: ["itens.forEach(async (item) => {"],
        categories: ["bugs"],
      },
    ],
    traps: [{ why: "`== undefined` cobre null e undefined de propósito", contains: "if (sku == undefined)" }],
  },
  {
    id: "js-03-perfil",
    file: "js-03-perfil.js",
    language: "javascript",
    about: "innerHTML com texto do usuário (XSS) ao lado de um textContent correto.",
    issues: [
      { what: "XSS: bio do usuário vai para innerHTML", contains: ["bio.innerHTML ="], categories: ["seguranca"] },
    ],
    traps: [{ why: "textContent não interpreta HTML; é seguro", contains: "titulo.textContent =" }],
  },
  {
    id: "js-04-debounce",
    file: "js-04-debounce.js",
    language: "javascript",
    about: "Código limpo: debounce correto. Não deveria haver achados relevantes.",
    issues: [],
    shortenable: [],
    traps: [
      {
        why: "função normal (não arrow) preserva o `this` do chamador de propósito",
        contains: "fn.apply(this, args);",
      },
    ],
  },
  {
    id: "js-05-ranking",
    file: "js-05-ranking.js",
    language: "javascript",
    about: "sort() ordena no lugar e altera o array de quem chamou.",
    issues: [
      {
        what: "sort muta o array recebido",
        contains: [".sort((a, b) => b.vendas - a.vendas)"],
        categories: ["bugs", "boas_praticas"],
      },
    ],
    traps: [{ why: "copia com spread antes de ordenar", contains: "return [...vendedores].sort(" }],
  },
  {
    id: "js-06-carrinho",
    file: "js-06-carrinho.js",
    language: "javascript",
    about: "Comparação exata de ponto flutuante numa regra de frete grátis.",
    issues: [
      {
        what: "=== entre floats quase nunca é verdadeiro",
        contains: ["return total - TAXA_ENTREGA === 100.0;"],
        categories: ["bugs"],
      },
    ],
    traps: [{ why: "comparação com tolerância relativa está correta", contains: "Math.abs(a - b) < Number.EPSILON" }],
  },
  {
    id: "js-07-relatorio",
    file: "js-07-relatorio.js",
    language: "javascript",
    about: "Duas consultas ao banco por cliente dentro do laço (N+1).",
    issues: [
      {
        what: "N+1: consultas sequenciais por cliente",
        contains: ["for (const id of clienteIds)", "await db.clientes.findById(id)", "await db.pedidos.findMany"],
        categories: ["performance"],
      },
    ],
    traps: [{ why: "contagem feita no banco, eficiente", contains: "return db.clientes.count({ ativo: true });" }],
  },
  {
    id: "ts-08-usuarios",
    file: "ts-08-usuarios.ts",
    language: "typescript",
    about: "Asserção não nula (!) sobre um find que pode não encontrar nada.",
    issues: [
      {
        what: "gerente pode ser undefined; ! esconde o erro",
        contains: ["return gerente!.email;"],
        categories: ["bugs"],
      },
    ],
    traps: [{ why: "optional chaining com valor padrão está correto", contains: "return usuario?.email ??" }],
  },
  {
    id: "ts-09-status",
    file: "ts-09-status.ts",
    language: "typescript",
    about: "case sem break cai no próximo; outro fallthrough é intencional e comentado.",
    issues: [
      {
        what: "falta break: 'pago' vira 'em_transito'",
        contains: [`case "pago":`, `status = "em_preparo";`],
        categories: ["bugs"],
      },
    ],
    traps: [{ why: "fallthrough intencional e documentado", contains: `case "cancelado":` }],
  },
  {
    id: "ts-10-carteira",
    file: "ts-10-carteira.ts",
    language: "typescript",
    about: "Checa saldo, espera um await e só depois debita: condição de corrida.",
    issues: [
      {
        what: "race condition entre a checagem de saldo e o débito",
        contains: [
          "conta.saldo < valor) return false;",
          "await registrarAuditoria(contaId, valor);",
          "conta.saldo -= valor;",
        ],
        categories: ["bugs", "seguranca"],
      },
    ],
    traps: [],
  },
  {
    id: "ts-11-tokens",
    file: "ts-11-tokens.ts",
    language: "typescript",
    about: "Segredo no código, token com Math.random e 'assinatura' que é só base64.",
    issues: [
      { what: "segredo hardcoded no código", contains: ["const SEGREDO_JWT ="], categories: ["seguranca"] },
      {
        what: "Math.random não é criptograficamente seguro",
        contains: ["return Math.random().toString(36)"],
        categories: ["seguranca"],
      },
      {
        what: "base64 não é assinatura e expõe o segredo",
        contains: ["return Buffer.from(`${payload}.${SEGREDO_JWT}`)"],
        categories: ["seguranca"],
      },
    ],
    traps: [{ why: "randomUUID usa gerador criptográfico", contains: "return randomUUID();" }],
  },
  {
    id: "ts-12-paginacao",
    file: "ts-12-paginacao.ts",
    language: "typescript",
    about: "Código limpo: paginação com validação. Não deveria haver achados relevantes.",
    issues: [],
    shortenable: [],
    traps: [
      { why: "páginas começam em 1, então o -1 está correto", contains: "const inicio = (atual - 1) * porPagina;" },
    ],
  },
  {
    id: "ts-13-agenda",
    file: "ts-13-agenda.ts",
    language: "typescript",
    about: "Mês 1-12 passado direto para Date (que usa 0-11); outra função usa isso certo.",
    issues: [
      { what: "Date usa meses 0-11: pula um mês", contains: ["return new Date(ano, mes, 1);"], categories: ["bugs"] },
    ],
    traps: [
      {
        why: "dia 0 do mês seguinte é o último dia do mês: correto com mes 1-12",
        contains: "return new Date(ano, mes, 0).getDate();",
      },
      { why: "domingo = 0 e sábado = 6", contains: "return dia === 0 || dia === 6;" },
    ],
  },
  {
    id: "ts-14-monitor",
    file: "ts-14-monitor.ts",
    language: "typescript",
    about: "setInterval sem limpar o anterior e callback async sem tratamento de erro.",
    issues: [
      {
        what: "chamar iniciar() duas vezes vaza o intervalo anterior",
        contains: ["this.timer = setInterval(async () => {"],
        categories: ["bugs", "performance"],
      },
      {
        what: "rejeição de lerTamanho não é tratada",
        contains: ["this.ultimoTamanho = await this.lerTamanho();"],
        categories: ["bugs", "boas_praticas"],
      },
    ],
    traps: [{ why: "limpeza correta do intervalo", contains: "if (this.timer) clearInterval(this.timer);" }],
  },
  {
    id: "py-15-carrinho",
    file: "py-15-carrinho.py",
    language: "python",
    about: "Lista mutável como valor padrão; ao lado, o padrão correto com None.",
    issues: [
      {
        what: "lista padrão é compartilhada entre chamadas",
        contains: ["def adicionar_item(item, itens=[]):"],
        categories: ["bugs", "boas_praticas"],
      },
    ],
    traps: [{ why: "padrão correto com None", contains: "extras = extras or {}" }],
  },
  {
    id: "py-16-busca",
    file: "py-16-busca.py",
    language: "python",
    about: "SQL montado com f-string; ao lado, consulta parametrizada correta.",
    issues: [{ what: "SQL injection via f-string", contains: [`cursor.execute(f"SELECT`], categories: ["seguranca"] }],
    traps: [{ why: "consulta parametrizada", contains: `WHERE id = ?", (cliente_id,))` }],
  },
  {
    id: "py-17-config",
    file: "py-17-config.py",
    language: "python",
    about: "except/pass que engole erros e arquivo aberto sem fechar.",
    issues: [
      {
        what: "erro engolido: devolve None em silêncio",
        contains: ["except Exception:", "        pass"],
        categories: ["bugs", "boas_praticas"],
      },
      {
        what: "arquivo aberto sem with/close",
        contains: ["arquivo = open(caminho)"],
        categories: ["boas_praticas", "bugs", "performance"],
      },
    ],
    // A escrita é atômica (temporário + os.replace) desde 2026-12-13: antes, o "w" direto no
    // arquivo final era um problema legítimo na linha da isca, e a IA era punida por apontá-lo.
    traps: [
      {
        why: "with fecha o arquivo e a troca com os.replace é atômica",
        contains: `with open(temporario, "w", encoding="utf-8") as arquivo:`,
      },
    ],
  },
  {
    id: "py-18-notas",
    file: "py-18-notas.py",
    language: "python",
    about: "Divisão por zero com lista vazia; outra função já trata isso.",
    issues: [
      {
        what: "ZeroDivisionError com lista vazia",
        contains: ["def media(notas):", "return total / len(notas)"],
        categories: ["bugs"],
      },
    ],
    traps: [{ why: "guarda de lista vazia", contains: "if not notas:" }],
  },
  {
    id: "py-19-pedido",
    file: "py-19-pedido.py",
    language: "python",
    about: "Código limpo: dataclasses com Decimal. Não deveria haver achados relevantes.",
    issues: [],
    shortenable: [],
    traps: [
      { why: "default_factory evita lista compartilhada", contains: "field(default_factory=list)" },
      { why: "start Decimal('0') evita misturar int e Decimal", contains: `Decimal("0"))` },
    ],
  },
  {
    id: "py-20-duplicados",
    file: "py-20-duplicados.py",
    language: "python",
    about: "Busca em lista dentro do laço (O(n²)); ao lado, busca em set correta.",
    issues: [
      {
        what: "`in` numa lista dentro do laço é quadrático",
        contains: ["if email not in unicos:"],
        categories: ["performance"],
      },
    ],
    traps: [{ why: "busca em set é O(1)", contains: "if e in proibidos]" }],
  },
  // Casos limpos adicionados em 2026-12-13: com só 3, cada execução valia 11 pontos em
  // limpo_ok e a oscilação de severidade parecia tendência. Com 8, vale ~4 pontos.
  {
    id: "js-21-totais",
    file: "js-21-totais.js",
    language: "javascript",
    about: "Código limpo: soma em centavos inteiros e formatação só para exibir.",
    issues: [],
    shortenable: [],
    traps: [
      {
        why: "`?? 0` só troca undefined/null; total 0 continua 0",
        contains: "(totais.get(clienteId) ?? 0) + valorCentavos",
      },
      {
        why: "dividir por 100 é só para exibir; o cálculo ficou em inteiros",
        contains: "formatoReal.format(centavos / 100)",
      },
    ],
  },
  {
    id: "ts-22-cache-lru",
    file: "ts-22-cache-lru.ts",
    language: "typescript",
    about: "Código limpo: cache LRU sobre a ordem de inserção do Map.",
    issues: [],
    shortenable: [],
    traps: [
      {
        why: "o `as V` é seguro: o has() logo acima garante a chave (e preserva valores undefined)",
        contains: "const valor = this.itens.get(chave) as V;",
      },
      {
        why: "Map itera na ordem de inserção; com size > capacidade >= 1 há sempre uma chave",
        contains: "const maisAntiga = this.itens.keys().next().value as K;",
      },
    ],
  },
  {
    id: "py-23-slug",
    file: "py-23-slug.py",
    language: "python",
    about: "Código limpo: slug com remoção de acentos e corte no tamanho.",
    issues: [],
    shortenable: [],
    traps: [
      {
        why: "depois da transliteração e do NFKD, descartar o que não é ASCII só tira acentos e outras escritas (documentado)",
        contains: '.encode("ascii", "ignore")',
      },
      { why: "o rstrip depois do corte evita hífen no fim", contains: 'return slug[:max_len].rstrip("-")' },
    ],
  },
  {
    id: "ts-24-flags",
    file: "ts-24-flags.ts",
    language: "typescript",
    about: "Código limpo: leitura de flag de configuração com valores aceitos explícitos.",
    issues: [],
    shortenable: [],
    traps: [
      { why: "string vazia usar o padrão é intencional e está documentado", contains: "if (!valor) return padrao;" },
      {
        why: "a mensagem não inclui o valor lido, só o nome da flag",
        contains: "throw new Error(`Valor inválido para a flag ${nome}`);",
      },
    ],
  },
  {
    id: "py-25-retentativas",
    file: "py-25-retentativas.py",
    language: "python",
    about: "Código limpo: retentativas com espera exponencial só para erros transitórios.",
    issues: [],
    shortenable: [],
    traps: [
      { why: "captura só a tupla de erros transitórios, não Exception", contains: "except erros:" },
      { why: "na última tentativa relança o erro original com o traceback", contains: "if tentativa == tentativas:" },
    ],
  },
  // Casos prolixos (passo 7, encurtações): código correto e sem bug, com trechos que
  // ficam menores sem mudar o comportamento.
  {
    id: "js-26-verboso",
    file: "js-26-verboso.js",
    language: "javascript",
    about: "Código prolixo sem bug: laço com push, acumulador manual e if/else em cadeia.",
    issues: [],
    traps: [],
    shortenable: [
      { what: "laço com push vira filter + map", contains: "const nomes = [];" },
      { what: "acumulador vira reduce", contains: "let total = 0;" },
      { what: "if/else em cadeia vira tabela", contains: 'if (status === "pago") {' },
    ],
  },
  {
    id: "ts-27-verboso",
    file: "ts-27-verboso.ts",
    language: "typescript",
    about: "Código prolixo sem bug: flag manual, filter com if e forEach com push.",
    issues: [],
    traps: [],
    shortenable: [
      { what: "flag manual vira some", contains: "let encontrou = false;" },
      { what: "forEach com push vira map", contains: "const titulos: string[] = [];" },
      { what: "variável reatribuída vira expressão", contains: "let texto = tarefa.titulo;" },
    ],
  },
  {
    id: "py-28-verboso",
    file: "py-28-verboso.py",
    language: "python",
    about: "Código prolixo sem bug: laço com append, contador manual e if que devolve booleano.",
    issues: [],
    traps: [],
    shortenable: [
      { what: "laço com append vira list comprehension", contains: "    resultado = []" },
      // O if/else é o que encolhe; com dict.get a inicialização `contagem = {}` continua (v7).
      { what: "contador manual vira Counter ou get", contains: "        if tamanho in contagem:" },
      { what: "if devolvendo True/False vira a própria comparação", contains: "    if valor > 0:" },
    ],
  },
];

export interface ResolvedCase extends CaseSpec {
  code: string;
  issueLines: { what: string; lines: number[]; categories: Category[] }[];
  trapLines: { why: string; line: number }[];
  shortenableLines?: { what: string; line: number }[];
}

function lineOf(lines: string[], marker: string, caseId: string): number {
  const hits = lines.flatMap((text, index) => (text.includes(marker) ? [index + 1] : []));
  if (hits.length !== 1) {
    throw new Error(`[${caseId}] trecho ${JSON.stringify(marker)} aparece ${hits.length} vezes (precisa ser 1)`);
  }
  return hits[0];
}

export function loadCases(dir = path.join(__dirname, "cases")): ResolvedCase[] {
  return CASES.map((spec) => {
    const code = readFileSync(path.join(dir, spec.file), "utf-8");
    const lines = code.split("\n");
    return {
      ...spec,
      code,
      issueLines: spec.issues.map((issue) => ({
        what: issue.what,
        categories: issue.categories,
        lines: issue.contains.map((marker) => lineOf(lines, marker, spec.id)),
      })),
      trapLines: spec.traps.map((trap) => ({ why: trap.why, line: lineOf(lines, trap.contains, spec.id) })),
      shortenableLines: spec.shortenable?.map((spot) => ({
        what: spot.what,
        line: lineOf(lines, spot.contains, spec.id),
      })),
    };
  });
}
