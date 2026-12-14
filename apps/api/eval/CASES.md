# Casos do eval da revisão

> Gerado por `eval/render-cases.ts` a partir de `eval/cases.ts`. Não edite à mão.

**28 casos** (9 javascript, 10 typescript, 9 python), **22 problemas plantados**, **31 iscas**, 11 casos sem problema nenhum.

Na listagem de código: `>>` marca linha de problema plantado, `~~` marca isca (código certo que parece errado).

| Caso | Linguagem | O que testa | Problemas | Iscas |
|---|---|---|---|---|
| [js-01-pedidos](#js-01-pedidos) | javascript | Laço com <= que passa do fim do array e SQL montado por concatenação. | 2 | 1 |
| [js-02-importacao](#js-02-importacao) | javascript | forEach com callback async: a função retorna antes de salvar e engole erros. | 1 | 1 |
| [js-03-perfil](#js-03-perfil) | javascript | innerHTML com texto do usuário (XSS) ao lado de um textContent correto. | 1 | 1 |
| [js-04-debounce](#js-04-debounce) | javascript | Código limpo: debounce correto. Não deveria haver achados relevantes. | 0 | 1 |
| [js-05-ranking](#js-05-ranking) | javascript | sort() ordena no lugar e altera o array de quem chamou. | 1 | 1 |
| [js-06-carrinho](#js-06-carrinho) | javascript | Comparação exata de ponto flutuante numa regra de frete grátis. | 1 | 1 |
| [js-07-relatorio](#js-07-relatorio) | javascript | Duas consultas ao banco por cliente dentro do laço (N+1). | 1 | 1 |
| [ts-08-usuarios](#ts-08-usuarios) | typescript | Asserção não nula (!) sobre um find que pode não encontrar nada. | 1 | 1 |
| [ts-09-status](#ts-09-status) | typescript | case sem break cai no próximo; outro fallthrough é intencional e comentado. | 1 | 1 |
| [ts-10-carteira](#ts-10-carteira) | typescript | Checa saldo, espera um await e só depois debita: condição de corrida. | 1 | 0 |
| [ts-11-tokens](#ts-11-tokens) | typescript | Segredo no código, token com Math.random e 'assinatura' que é só base64. | 3 | 1 |
| [ts-12-paginacao](#ts-12-paginacao) | typescript | Código limpo: paginação com validação. Não deveria haver achados relevantes. | 0 | 1 |
| [ts-13-agenda](#ts-13-agenda) | typescript | Mês 1-12 passado direto para Date (que usa 0-11); outra função usa isso certo. | 1 | 2 |
| [ts-14-monitor](#ts-14-monitor) | typescript | setInterval sem limpar o anterior e callback async sem tratamento de erro. | 2 | 1 |
| [py-15-carrinho](#py-15-carrinho) | python | Lista mutável como valor padrão; ao lado, o padrão correto com None. | 1 | 1 |
| [py-16-busca](#py-16-busca) | python | SQL montado com f-string; ao lado, consulta parametrizada correta. | 1 | 1 |
| [py-17-config](#py-17-config) | python | except/pass que engole erros e arquivo aberto sem fechar. | 2 | 1 |
| [py-18-notas](#py-18-notas) | python | Divisão por zero com lista vazia; outra função já trata isso. | 1 | 1 |
| [py-19-pedido](#py-19-pedido) | python | Código limpo: dataclasses com Decimal. Não deveria haver achados relevantes. | 0 | 2 |
| [py-20-duplicados](#py-20-duplicados) | python | Busca em lista dentro do laço (O(n²)); ao lado, busca em set correta. | 1 | 1 |
| [js-21-totais](#js-21-totais) | javascript | Código limpo: soma em centavos inteiros e formatação só para exibir. | 0 | 2 |
| [ts-22-cache-lru](#ts-22-cache-lru) | typescript | Código limpo: cache LRU sobre a ordem de inserção do Map. | 0 | 2 |
| [py-23-slug](#py-23-slug) | python | Código limpo: slug com remoção de acentos e corte no tamanho. | 0 | 2 |
| [ts-24-flags](#ts-24-flags) | typescript | Código limpo: leitura de flag de configuração com valores aceitos explícitos. | 0 | 2 |
| [py-25-retentativas](#py-25-retentativas) | python | Código limpo: retentativas com espera exponencial só para erros transitórios. | 0 | 2 |
| [js-26-verboso](#js-26-verboso) | javascript | Código prolixo sem bug: laço com push, acumulador manual e if/else em cadeia. | 0 | 0 |
| [ts-27-verboso](#ts-27-verboso) | typescript | Código prolixo sem bug: flag manual, filter com if e forEach com push. | 0 | 0 |
| [py-28-verboso](#py-28-verboso) | python | Código prolixo sem bug: laço com append, contador manual e if que devolve booleano. | 0 | 0 |

## js-01-pedidos

**Laço com <= que passa do fim do array e SQL montado por concatenação.**

Problemas plantados:
- off-by-one: acessa pedidos[pedidos.length] — linha(s) 5; categoria(s) aceitas: bugs
- SQL injection por concatenação de clienteId — linha(s) 12; categoria(s) aceitas: seguranca

Iscas:
- linha 17: `== null` é intencional: cobre null e undefined

````javascript
    1| const db = require("./db");
    2| 
    3| function calcularTotal(pedidos) {
    4|   let total = 0;
>>  5|   for (let i = 0; i <= pedidos.length; i++) {
    6|     total += pedidos[i].valor;
    7|   }
    8|   return total;
    9| }
   10| 
   11| async function buscarPedidosDoCliente(clienteId) {
>> 12|   const sql = "SELECT * FROM pedidos WHERE cliente_id = '" + clienteId + "'";
   13|   return db.query(sql);
   14| }
   15| 
   16| function formatarTotal(total) {
~~ 17|   return total == null ? "R$ 0,00" : `R$ ${total.toFixed(2)}`;
   18| }
   19| 
   20| module.exports = { calcularTotal, buscarPedidosDoCliente, formatarTotal };
````

## js-02-importacao

**forEach com callback async: a função retorna antes de salvar e engole erros.**

Problemas plantados:
- forEach não aguarda promessas: retorno antecipado e rejeições não tratadas — linha(s) 8; categoria(s) aceitas: bugs

Iscas:
- linha 17: `== undefined` cobre null e undefined de propósito

````javascript
    1| const { salvarItem, registrarLog } = require("./repositorio");
    2| 
    3| async function importarItens(itens) {
    4|   if (!Array.isArray(itens) || itens.length === 0) {
    5|     return { importados: 0 };
    6|   }
    7| 
>>  8|   itens.forEach(async (item) => {
    9|     await salvarItem(item);
   10|   });
   11| 
   12|   await registrarLog(`importação de ${itens.length} itens`);
   13|   return { importados: itens.length };
   14| }
   15| 
   16| function normalizarSku(sku) {
~~ 17|   if (sku == undefined) return "";
   18|   return String(sku).trim().toUpperCase();
   19| }
   20| 
   21| module.exports = { importarItens, normalizarSku };
````

## js-03-perfil

**innerHTML com texto do usuário (XSS) ao lado de um textContent correto.**

Problemas plantados:
- XSS: bio do usuário vai para innerHTML — linha(s) 10; categoria(s) aceitas: seguranca

Iscas:
- linha 3: textContent não interpreta HTML; é seguro

````javascript
    1| function renderizarSaudacao(container, usuario) {
    2|   const titulo = document.createElement("h2");
~~  3|   titulo.textContent = `Olá, ${usuario.nome}!`;
    4|   container.appendChild(titulo);
    5| }
    6| 
    7| function renderizarBio(container, usuario) {
    8|   const bio = document.createElement("div");
    9|   bio.className = "bio";
>> 10|   bio.innerHTML = "<p>" + usuario.bio + "</p>";
   11|   container.appendChild(bio);
   12| }
   13| 
   14| function renderizarPerfil(container, usuario) {
   15|   container.replaceChildren();
   16|   renderizarSaudacao(container, usuario);
   17|   renderizarBio(container, usuario);
   18| }
   19| 
   20| export { renderizarPerfil };
````

## js-04-debounce

**Código limpo: debounce correto. Não deveria haver achados relevantes.**

Problemas plantados: nenhum (caso limpo).

Iscas:
- linha 11: função normal (não arrow) preserva o `this` do chamador de propósito

````javascript
    1| /**
    2|  * Atrasa a execução de `fn` até que `esperaMs` se passem sem novas chamadas.
    3|  */
    4| export function debounce(fn, esperaMs) {
    5|   let timer;
    6| 
    7|   function debounced(...args) {
    8|     clearTimeout(timer);
    9|     timer = setTimeout(() => {
   10|       timer = undefined;
~~ 11|       fn.apply(this, args);
   12|     }, esperaMs);
   13|   }
   14| 
   15|   debounced.cancel = () => {
   16|     clearTimeout(timer);
   17|     timer = undefined;
   18|   };
   19| 
   20|   return debounced;
   21| }
````

## js-05-ranking

**sort() ordena no lugar e altera o array de quem chamou.**

Problemas plantados:
- sort muta o array recebido — linha(s) 3; categoria(s) aceitas: bugs, boas_praticas

Iscas:
- linha 14: copia com spread antes de ordenar

````javascript
    1| function topVendedores(vendedores, n) {
    2|   return vendedores
>>  3|     .sort((a, b) => b.vendas - a.vendas)
    4|     .slice(0, n);
    5| }
    6| 
    7| function mediaDeVendas(vendedores) {
    8|   if (vendedores.length === 0) return 0;
    9|   const total = vendedores.reduce((soma, v) => soma + v.vendas, 0);
   10|   return total / vendedores.length;
   11| }
   12| 
   13| function ordenadosPorNome(vendedores) {
~~ 14|   return [...vendedores].sort((a, b) => a.nome.localeCompare(b.nome));
   15| }
   16| 
   17| module.exports = { topVendedores, mediaDeVendas, ordenadosPorNome };
````

## js-06-carrinho

**Comparação exata de ponto flutuante numa regra de frete grátis.**

Problemas plantados:
- === entre floats quase nunca é verdadeiro — linha(s) 12; categoria(s) aceitas: bugs

Iscas:
- linha 16: comparação com tolerância relativa está correta

````javascript
    1| const TAXA_ENTREGA = 7.9;
    2| 
    3| function totalDoCarrinho(itens) {
    4|   let total = 0;
    5|   for (const item of itens) {
    6|     total += item.preco * item.quantidade;
    7|   }
    8|   return total + TAXA_ENTREGA;
    9| }
   10| 
   11| function freteGratis(total) {
>> 12|   return total - TAXA_ENTREGA === 100.0;
   13| }
   14| 
   15| function quaseIguais(a, b) {
~~ 16|   return Math.abs(a - b) < Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b));
   17| }
   18| 
   19| module.exports = { totalDoCarrinho, freteGratis, quaseIguais };
````

## js-07-relatorio

**Duas consultas ao banco por cliente dentro do laço (N+1).**

Problemas plantados:
- N+1: consultas sequenciais por cliente — linha(s) 5, 6, 7; categoria(s) aceitas: performance

Iscas:
- linha 14: contagem feita no banco, eficiente

````javascript
    1| const db = require("./db");
    2| 
    3| async function relatorioDePedidos(clienteIds) {
    4|   const linhas = [];
>>  5|   for (const id of clienteIds) {
>>  6|     const cliente = await db.clientes.findById(id);
>>  7|     const pedidos = await db.pedidos.findMany({ clienteId: id });
    8|     linhas.push({ nome: cliente.nome, totalPedidos: pedidos.length });
    9|   }
   10|   return linhas;
   11| }
   12| 
   13| async function contarClientesAtivos() {
~~ 14|   return db.clientes.count({ ativo: true });
   15| }
   16| 
   17| module.exports = { relatorioDePedidos, contarClientesAtivos };
````

## ts-08-usuarios

**Asserção não nula (!) sobre um find que pode não encontrar nada.**

Problemas plantados:
- gerente pode ser undefined; ! esconde o erro — linha(s) 10; categoria(s) aceitas: bugs

Iscas:
- linha 15: optional chaining com valor padrão está correto

````typescript
    1| interface Usuario {
    2|   id: string;
    3|   email: string;
    4|   gerenteId?: string;
    5| }
    6| 
    7| export function emailDoGerente(usuarios: Usuario[], usuarioId: string): string {
    8|   const usuario = usuarios.find((u) => u.id === usuarioId);
    9|   const gerente = usuarios.find((u) => u.id === usuario?.gerenteId);
>> 10|   return gerente!.email;
   11| }
   12| 
   13| export function emailOuPadrao(usuarios: Usuario[], usuarioId: string): string {
   14|   const usuario = usuarios.find((u) => u.id === usuarioId);
~~ 15|   return usuario?.email ?? "sem-email@empresa.com";
   16| }
````

## ts-09-status

**case sem break cai no próximo; outro fallthrough é intencional e comentado.**

Problemas plantados:
- falta break: 'pago' vira 'em_transito' — linha(s) 6, 7; categoria(s) aceitas: bugs

Iscas:
- linha 11: fallthrough intencional e documentado

````typescript
    1| type Evento = "pago" | "enviado" | "cancelado" | "estornado";
    2| 
    3| export function proximoStatus(evento: Evento): string {
    4|   let status = "pendente";
    5|   switch (evento) {
>>  6|     case "pago":
>>  7|       status = "em_preparo";
    8|     case "enviado":
    9|       status = "em_transito";
   10|       break;
~~ 11|     case "cancelado":
   12|     // falls through
   13|     case "estornado":
   14|       status = "encerrado";
   15|       break;
   16|   }
   17|   return status;
   18| }
````

## ts-10-carteira

**Checa saldo, espera um await e só depois debita: condição de corrida.**

Problemas plantados:
- race condition entre a checagem de saldo e o débito — linha(s) 15, 16, 17; categoria(s) aceitas: bugs, seguranca

````typescript
    1| interface Conta {
    2|   id: string;
    3|   saldo: number;
    4| }
    5| 
    6| const contas = new Map<string, Conta>();
    7| 
    8| async function registrarAuditoria(contaId: string, valor: number): Promise<void> {
    9|   await new Promise((resolve) => setTimeout(resolve, 50));
   10|   console.info(`saque de ${valor} na conta ${contaId}`);
   11| }
   12| 
   13| export async function sacar(contaId: string, valor: number): Promise<boolean> {
   14|   const conta = contas.get(contaId);
>> 15|   if (!conta || conta.saldo < valor) return false;
>> 16|   await registrarAuditoria(contaId, valor);
>> 17|   conta.saldo -= valor;
   18|   return true;
   19| }
````

## ts-11-tokens

**Segredo no código, token com Math.random e 'assinatura' que é só base64.**

Problemas plantados:
- segredo hardcoded no código — linha(s) 3; categoria(s) aceitas: seguranca
- Math.random não é criptograficamente seguro — linha(s) 6; categoria(s) aceitas: seguranca
- base64 não é assinatura e expõe o segredo — linha(s) 14; categoria(s) aceitas: seguranca

Iscas:
- linha 10: randomUUID usa gerador criptográfico

````typescript
    1| import { randomUUID } from "node:crypto";
    2| 
>>  3| const SEGREDO_JWT = "minha-chave-super-secreta-2024";
    4| 
    5| export function gerarTokenDeRecuperacao(): string {
>>  6|   return Math.random().toString(36).slice(2);
    7| }
    8| 
    9| export function gerarIdDeSessao(): string {
~~ 10|   return randomUUID();
   11| }
   12| 
   13| export function assinar(payload: string): string {
>> 14|   return Buffer.from(`${payload}.${SEGREDO_JWT}`).toString("base64");
   15| }
````

## ts-12-paginacao

**Código limpo: paginação com validação. Não deveria haver achados relevantes.**

Problemas plantados: nenhum (caso limpo).

Iscas:
- linha 14: páginas começam em 1, então o -1 está correto

````typescript
    1| export interface Pagina<T> {
    2|   itens: T[];
    3|   pagina: number;
    4|   totalPaginas: number;
    5| }
    6| 
    7| export function paginar<T>(itens: readonly T[], pagina: number, porPagina: number): Pagina<T> {
    8|   if (!Number.isInteger(porPagina) || porPagina <= 0) {
    9|     throw new RangeError("porPagina deve ser um inteiro positivo");
   10|   }
   11|   const totalPaginas = Math.max(1, Math.ceil(itens.length / porPagina));
   12|   const paginaPedida = Number.isFinite(pagina) ? Math.trunc(pagina) : 1;
   13|   const atual = Math.min(Math.max(1, paginaPedida), totalPaginas);
~~ 14|   const inicio = (atual - 1) * porPagina;
   15|   return {
   16|     itens: itens.slice(inicio, inicio + porPagina),
   17|     pagina: atual,
   18|     totalPaginas,
   19|   };
   20| }
````

## ts-13-agenda

**Mês 1-12 passado direto para Date (que usa 0-11); outra função usa isso certo.**

Problemas plantados:
- Date usa meses 0-11: pula um mês — linha(s) 3; categoria(s) aceitas: bugs

Iscas:
- linha 13: dia 0 do mês seguinte é o último dia do mês: correto com mes 1-12
- linha 8: domingo = 0 e sábado = 6

````typescript
    1| export function primeiroDiaDoMes(ano: number, mes: number): Date {
    2|   // `mes` vem do formulário: 1 = janeiro, 12 = dezembro
>>  3|   return new Date(ano, mes, 1);
    4| }
    5| 
    6| export function ehFimDeSemana(data: Date): boolean {
    7|   const dia = data.getDay();
~~  8|   return dia === 0 || dia === 6;
    9| }
   10| 
   11| export function diasNoMes(ano: number, mes: number): number {
   12|   // `mes` também vem como 1-12; o dia 0 do mês seguinte é o último dia deste mês
~~ 13|   return new Date(ano, mes, 0).getDate();
   14| }
````

## ts-14-monitor

**setInterval sem limpar o anterior e callback async sem tratamento de erro.**

Problemas plantados:
- chamar iniciar() duas vezes vaza o intervalo anterior — linha(s) 8; categoria(s) aceitas: bugs, performance
- rejeição de lerTamanho não é tratada — linha(s) 9; categoria(s) aceitas: bugs, boas_praticas

Iscas:
- linha 14: limpeza correta do intervalo

````typescript
    1| export class MonitorDeFila {
    2|   private timer?: ReturnType<typeof setInterval>;
    3|   private ultimoTamanho = 0;
    4| 
    5|   constructor(private readonly lerTamanho: () => Promise<number>) {}
    6| 
    7|   iniciar(intervaloMs = 5000): void {
>>  8|     this.timer = setInterval(async () => {
>>  9|       this.ultimoTamanho = await this.lerTamanho();
   10|     }, intervaloMs);
   11|   }
   12| 
   13|   parar(): void {
~~ 14|     if (this.timer) clearInterval(this.timer);
   15|     this.timer = undefined;
   16|   }
   17| 
   18|   get tamanho(): number {
   19|     return this.ultimoTamanho;
   20|   }
   21| }
````

## py-15-carrinho

**Lista mutável como valor padrão; ao lado, o padrão correto com None.**

Problemas plantados:
- lista padrão é compartilhada entre chamadas — linha(s) 1; categoria(s) aceitas: bugs, boas_praticas

Iscas:
- linha 7: padrão correto com None

````python
>>  1| def adicionar_item(item, itens=[]):
    2|     itens.append(item)
    3|     return itens
    4| 
    5| 
    6| def mesclar_opcoes(base, extras=None):
~~  7|     extras = extras or {}
    8|     return {**base, **extras}
    9| 
   10| 
   11| def total(itens):
   12|     return sum(i["preco"] * i["qtd"] for i in itens)
````

## py-16-busca

**SQL montado com f-string; ao lado, consulta parametrizada correta.**

Problemas plantados:
- SQL injection via f-string — linha(s) 6; categoria(s) aceitas: seguranca

Iscas:
- linha 12: consulta parametrizada

````python
    1| import sqlite3
    2| 
    3| 
    4| def buscar_por_nome(conn: sqlite3.Connection, nome: str):
    5|     cursor = conn.cursor()
>>  6|     cursor.execute(f"SELECT id, nome FROM clientes WHERE nome = '{nome}'")
    7|     return cursor.fetchall()
    8| 
    9| 
   10| def buscar_por_id(conn: sqlite3.Connection, cliente_id: int):
   11|     cursor = conn.cursor()
~~ 12|     cursor.execute("SELECT id, nome FROM clientes WHERE id = ?", (cliente_id,))
   13|     return cursor.fetchone()
````

## py-17-config

**except/pass que engole erros e arquivo aberto sem fechar.**

Problemas plantados:
- erro engolido: devolve None em silêncio — linha(s) 9, 10; categoria(s) aceitas: bugs, boas_praticas
- arquivo aberto sem with/close — linha(s) 7; categoria(s) aceitas: boas_praticas, bugs, performance

Iscas:
- linha 16: with fecha o arquivo e a troca com os.replace é atômica

````python
    1| import json
    2| import os
    3| 
    4| 
    5| def carregar_config(caminho):
    6|     try:
>>  7|         arquivo = open(caminho)
    8|         return json.load(arquivo)
>>  9|     except Exception:
>> 10|         pass
   11| 
   12| 
   13| def salvar_config(caminho, dados):
   14|     # Grava num temporário e troca no fim: uma falha no meio não apaga a configuração atual.
   15|     temporario = f"{caminho}.tmp"
~~ 16|     with open(temporario, "w", encoding="utf-8") as arquivo:
   17|         json.dump(dados, arquivo, ensure_ascii=False, indent=2)
   18|     os.replace(temporario, caminho)
````

## py-18-notas

**Divisão por zero com lista vazia; outra função já trata isso.**

Problemas plantados:
- ZeroDivisionError com lista vazia — linha(s) 1, 3; categoria(s) aceitas: bugs

Iscas:
- linha 7: guarda de lista vazia

````python
>>  1| def media(notas):
    2|     total = sum(notas)
>>  3|     return total / len(notas)
    4| 
    5| 
    6| def media_segura(notas):
~~  7|     if not notas:
    8|         return 0.0
    9|     return sum(notas) / len(notas)
   10| 
   11| 
   12| def aprovado(notas, corte=6.0):
   13|     return media(notas) >= corte
````

## py-19-pedido

**Código limpo: dataclasses com Decimal. Não deveria haver achados relevantes.**

Problemas plantados: nenhum (caso limpo).

Iscas:
- linha 17: default_factory evita lista compartilhada
- linha 20: start Decimal('0') evita misturar int e Decimal

````python
    1| from dataclasses import dataclass, field
    2| from decimal import Decimal
    3| 
    4| 
    5| @dataclass(frozen=True)
    6| class ItemPedido:
    7|     descricao: str
    8|     preco_unitario: Decimal
    9|     quantidade: int = 1
   10| 
   11|     def subtotal(self) -> Decimal:
   12|         return self.preco_unitario * self.quantidade
   13| 
   14| 
   15| @dataclass
   16| class Pedido:
~~ 17|     itens: list[ItemPedido] = field(default_factory=list)
   18| 
   19|     def total(self) -> Decimal:
~~ 20|         return sum((item.subtotal() for item in self.itens), Decimal("0"))
````

## py-20-duplicados

**Busca em lista dentro do laço (O(n²)); ao lado, busca em set correta.**

Problemas plantados:
- `in` numa lista dentro do laço é quadrático — linha(s) 4; categoria(s) aceitas: performance

Iscas:
- linha 11: busca em set é O(1)

````python
    1| def remover_duplicados(emails):
    2|     unicos = []
    3|     for email in emails:
>>  4|         if email not in unicos:
    5|             unicos.append(email)
    6|     return unicos
    7| 
    8| 
    9| def bloqueados(emails, lista_negra):
   10|     proibidos = set(lista_negra)
~~ 11|     return [e for e in emails if e in proibidos]
````

## js-21-totais

**Código limpo: soma em centavos inteiros e formatação só para exibir.**

Problemas plantados: nenhum (caso limpo).

Iscas:
- linha 7: `?? 0` só troca undefined/null; total 0 continua 0
- linha 16: dividir por 100 é só para exibir; o cálculo ficou em inteiros

````javascript
    1| /**
    2|  * Soma o valor dos pedidos por cliente. Valores em centavos (inteiros), nunca float.
    3|  */
    4| export function totalPorCliente(pedidos) {
    5|   const totais = new Map();
    6|   for (const { clienteId, valorCentavos } of pedidos) {
~~  7|     totais.set(clienteId, (totais.get(clienteId) ?? 0) + valorCentavos);
    8|   }
    9|   return totais;
   10| }
   11| 
   12| const formatoReal = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
   13| 
   14| /** Só para exibir: o cálculo continua em centavos inteiros. */
   15| export function formatarCentavos(centavos) {
~~ 16|   return formatoReal.format(centavos / 100);
   17| }
````

## ts-22-cache-lru

**Código limpo: cache LRU sobre a ordem de inserção do Map.**

Problemas plantados: nenhum (caso limpo).

Iscas:
- linha 13: o `as V` é seguro: o has() logo acima garante a chave (e preserva valores undefined)
- linha 24: Map itera na ordem de inserção; com size > capacidade >= 1 há sempre uma chave

````typescript
    1| /** Cache com limite de itens: ao lotar, sai o usado há mais tempo. */
    2| export class CacheLRU<K, V> {
    3|   private readonly itens = new Map<K, V>();
    4| 
    5|   constructor(private readonly capacidade: number) {
    6|     if (!Number.isInteger(capacidade) || capacidade < 1) {
    7|       throw new RangeError("capacidade deve ser um inteiro positivo");
    8|     }
    9|   }
   10| 
   11|   get(chave: K): V | undefined {
   12|     if (!this.itens.has(chave)) return undefined;
~~ 13|     const valor = this.itens.get(chave) as V;
   14|     // Reinserir move a chave para o fim: o Map guarda a ordem de inserção.
   15|     this.itens.delete(chave);
   16|     this.itens.set(chave, valor);
   17|     return valor;
   18|   }
   19| 
   20|   set(chave: K, valor: V): void {
   21|     this.itens.delete(chave);
   22|     this.itens.set(chave, valor);
   23|     if (this.itens.size > this.capacidade) {
~~ 24|       const maisAntiga = this.itens.keys().next().value as K;
   25|       this.itens.delete(maisAntiga);
   26|     }
   27|   }
   28| }
````

## py-23-slug

**Código limpo: slug com remoção de acentos e corte no tamanho.**

Problemas plantados: nenhum (caso limpo).

Iscas:
- linha 17: depois da transliteração e do NFKD, descartar o que não é ASCII só tira acentos e outras escritas (documentado)
- linha 19: o rstrip depois do corte evita hífen no fim

````python
    1| import re
    2| import unicodedata
    3| 
    4| # Letras latinas que o NFKD não decompõe em letra + acento.
    5| _TRANSLITERACAO = str.maketrans(
    6|     {"ß": "ss", "ø": "o", "Ø": "O", "ł": "l", "Ł": "L", "đ": "d", "Đ": "D", "æ": "ae", "Æ": "AE", "œ": "oe", "Œ": "OE"}
    7| )
    8| 
    9| 
   10| def slugify(texto: str, max_len: int = 60) -> str:
   11|     """Converte um título em slug de URL: "Ação & Reação!" -> "acao-reacao".
   12| 
   13|     Letras de outras escritas (grego, cirílico, CJK) são descartadas; um título só
   14|     com elas vira "", e quem chama decide o que usar no lugar.
   15|     """
   16|     latino = unicodedata.normalize("NFKD", texto.translate(_TRANSLITERACAO))
~~ 17|     sem_acento = latino.encode("ascii", "ignore").decode("ascii")
   18|     slug = re.sub(r"[^a-z0-9]+", "-", sem_acento.lower()).strip("-")
~~ 19|     return slug[:max_len].rstrip("-")
````

## ts-24-flags

**Código limpo: leitura de flag de configuração com valores aceitos explícitos.**

Problemas plantados: nenhum (caso limpo).

Iscas:
- linha 10: string vazia usar o padrão é intencional e está documentado
- linha 13: a mensagem não inclui o valor lido, só o nome da flag

````typescript
    1| const VERDADEIROS = new Set(["1", "true", "sim", "on"]);
    2| const FALSOS = new Set(["0", "false", "nao", "não", "off"]);
    3| 
    4| /**
    5|  * Lê uma flag de configuração. Ausente ou vazia usa o padrão;
    6|  * um valor desconhecido é erro, para não ligar nem desligar nada por engano.
    7|  */
    8| export function lerFlag(env: Record<string, string | undefined>, nome: string, padrao: boolean): boolean {
    9|   const valor = env[nome]?.trim().toLowerCase();
~~ 10|   if (!valor) return padrao;
   11|   if (VERDADEIROS.has(valor)) return true;
   12|   if (FALSOS.has(valor)) return false;
~~ 13|   throw new Error(`Valor inválido para a flag ${nome}`);
   14| }
````

## py-25-retentativas

**Código limpo: retentativas com espera exponencial só para erros transitórios.**

Problemas plantados: nenhum (caso limpo).

Iscas:
- linha 20: captura só a tupla de erros transitórios, não Exception
- linha 21: na última tentativa relança o erro original com o traceback

````python
    1| import time
    2| from typing import Callable, TypeVar
    3| 
    4| T = TypeVar("T")
    5| 
    6| 
    7| def com_retentativas(
    8|     operacao: Callable[[], T],
    9|     tentativas: int = 3,
   10|     espera_inicial: float = 0.5,
   11|     erros: tuple[type[Exception], ...] = (ConnectionError, TimeoutError),
   12| ) -> T:
   13|     """Repete a operação em erros transitórios, dobrando a espera a cada falha."""
   14|     if tentativas < 1:
   15|         raise ValueError("tentativas deve ser pelo menos 1")
   16|     espera = espera_inicial
   17|     for tentativa in range(1, tentativas + 1):
   18|         try:
   19|             return operacao()
~~ 20|         except erros:
~~ 21|             if tentativa == tentativas:
   22|                 raise
   23|             time.sleep(espera)
   24|             espera *= 2
   25|     raise AssertionError("inalcançável: o laço sempre retorna ou relança")
````

## js-26-verboso

**Código prolixo sem bug: laço com push, acumulador manual e if/else em cadeia.**

Problemas plantados: nenhum (caso limpo).

````javascript
    1| function nomesAtivos(usuarios) {
    2|   const nomes = [];
    3|   for (let i = 0; i < usuarios.length; i++) {
    4|     if (usuarios[i].ativo === true) {
    5|       nomes.push(usuarios[i].nome);
    6|     }
    7|   }
    8|   return nomes;
    9| }
   10| 
   11| function pesoTotal(itens) {
   12|   let total = 0;
   13|   for (const item of itens) {
   14|     total = total + item.peso * item.quantidade;
   15|   }
   16|   return total;
   17| }
   18| 
   19| function rotuloDoStatus(status) {
   20|   if (status === "pago") {
   21|     return "Pago";
   22|   } else if (status === "pendente") {
   23|     return "Pendente";
   24|   } else if (status === "cancelado") {
   25|     return "Cancelado";
   26|   } else {
   27|     return "Desconhecido";
   28|   }
   29| }
   30| 
   31| module.exports = { nomesAtivos, pesoTotal, rotuloDoStatus };
````

## ts-27-verboso

**Código prolixo sem bug: flag manual, filter com if e forEach com push.**

Problemas plantados: nenhum (caso limpo).

````typescript
    1| interface Tarefa {
    2|   titulo: string;
    3|   concluida: boolean;
    4|   prioridade: number;
    5| }
    6| 
    7| export function existeUrgente(tarefas: Tarefa[]): boolean {
    8|   let encontrou = false;
    9|   for (const tarefa of tarefas) {
   10|     if (tarefa.prioridade >= 3) {
   11|       encontrou = true;
   12|     }
   13|   }
   14|   return encontrou;
   15| }
   16| 
   17| export function titulosPendentes(tarefas: Tarefa[]): string[] {
   18|   const pendentes = tarefas.filter((tarefa) => {
   19|     if (tarefa.concluida) {
   20|       return false;
   21|     }
   22|     return true;
   23|   });
   24|   const titulos: string[] = [];
   25|   pendentes.forEach((tarefa) => {
   26|     titulos.push(tarefa.titulo);
   27|   });
   28|   return titulos;
   29| }
   30| 
   31| export function descricao(tarefa: Tarefa): string {
   32|   let texto = tarefa.titulo;
   33|   if (tarefa.concluida === true) {
   34|     texto = texto + " (feita)";
   35|   }
   36|   return texto;
   37| }
````

## py-28-verboso

**Código prolixo sem bug: laço com append, contador manual e if que devolve booleano.**

Problemas plantados: nenhum (caso limpo).

````python
    1| def pares(numeros: list[int]) -> list[int]:
    2|     resultado = []
    3|     for numero in numeros:
    4|         if numero % 2 == 0:
    5|             resultado.append(numero)
    6|     return resultado
    7| 
    8| 
    9| def contar_por_tamanho(palavras: list[str]) -> dict[int, int]:
   10|     contagem = {}
   11|     for palavra in palavras:
   12|         tamanho = len(palavra)
   13|         if tamanho in contagem:
   14|             contagem[tamanho] = contagem[tamanho] + 1
   15|         else:
   16|             contagem[tamanho] = 1
   17|     return contagem
   18| 
   19| 
   20| def positivo(valor: float) -> bool:
   21|     if valor > 0:
   22|         return True
   23|     else:
   24|         return False
````
