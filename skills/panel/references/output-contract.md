# Contrato de saída: panel

Tirado do `SKILL.md` desta skill, sem acréscimo. Em dúvida, vale o `SKILL.md`.

## Recebe

Mostra memoria, status, personalidade, identidade, operacoes, custos e o fio da conversa, e acende as areas das extensoes instaladas. Use quando o usuario pedir pra "abrir o painel", "subir o dashboard", "ver a memoria do agente", "reiniciar o painel", "qual a URL e a senha do painel", ou "fechar o painel".

## Devolve

Sobe, reinicia, abre e explica o painel web do assistente Prumo da Locadora, nos dois modos (local no PC e servidor na VPS).

## Nunca faz

- Ele so LE arquivos, nunca escreve.
- Token e cookie sao bloqueados pela sanitizacao do painel e nunca aparecem na tela.
- Qualquer coisa errada cai na senha de sempre e deixa no journal uma linha dizendo o motivo (nunca o JWT).
