v2: ferramentas type_check (TS/JS) e check_package (OSV.dev, JS/TS/Python), oferecidas por linguagem

- `type_check`: compilador TypeScript em memória (strict no TS, checkJs no JS), ignora erros de import e de tipos do Node; até 20 diagnósticos.
- `check_package`: vulnerabilidades conhecidas de um pacote npm/PyPI numa versão exata; envia só ecossistema, nome e versão.
- As ferramentas passam a depender da linguagem da análise; o system prompt deixa de citar `find_text` pelo nome e só diz que há ferramentas para confirmar problemas.
- Mudança de harness: o `package-lock.json` mudou (`typescript` foi para `dependencies`), então esta rodada precisa de `--approve-harness`.
- Expectativa: casos TS/JS podem ganhar em "linha exata" e "iscas ok" se a IA usar o `type_check` para confirmar; os casos do eval não têm dependências com versão, então o `check_package` não deve ser usado.
