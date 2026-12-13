v1: loop de ferramentas (find_text) + ancoragem por snippet + rodada de correção + "confirme antes de reportar"

- Loop manual na Messages API: a IA chama `find_text` quando quer; até 4 rodadas em PADRÃO, e na última as ferramentas são desligadas (tool_choice "none") para forçar a resposta final.
- Cada achado da IA cita o trecho exato (`snippet`). O servidor confere: corrige a linha se o trecho estiver em outra, rejeita se não existir; uma rodada de correção para os rejeitados.
- Prompt: "quando não tiver certeza, confirme antes de reportar; se não conseguir confirmar, não reporte".
- Fora de propósito desta variante: calibração de severidade (fica para a próxima, para medir cada efeito separado).
