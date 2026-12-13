# Fronteira de confiança dos agentes

Este texto vem da auditoria de segurança de 13/12/2026 (item A3) e diz, sem rodeio, em quem o
sistema confia e onde a defesa termina.

## O descritor do agente é código

O descritor de um agente (o arquivo que o define, com seus `promptHooks`) é **código**, não texto de
configuração. Quem escreve nele roda shell, como o usuário do agente, a cada mensagem da sessão.

- Os `promptHooks` do descritor são gravados pelo runner em `<pasta de estado>/prompt-hooks/<id da
  sessão>.json` e executados por `hooks/prompt-hooks-sessao.py` (caminho do Codex), cada comando por
  `sh -c`.
- **Descritor vindo de fora** (de outra pessoa, de outro repositório, de um arquivo importado) precisa de
  revisão dos `promptHooks` antes de entrar: leia cada comando como se fosse um script que você vai
  rodar na sua máquina.
- Quem administra a máquina decide o que entra. O agente não aprova descritor por conta própria.

## Lista de negação preventiva

O `hooks/prompt-hooks-sessao.py` recusa, com aviso no stderr (`RECUSADO (<motivo>)`), os comandos que casam:

- `rm` recursivo apontando para `/` ou `/*` (inclusive com `sudo`, `-rf`, `-fr`, `--recursive`) e qualquer
  `rm --no-preserve-root`;
- `curl ... | sh`, `curl ... | bash`, `wget ... | sh`, `wget ... | bash` (também com `sudo` no meio do pipe).

O resto segue igual: o comando recusado não roda, os demais da lista rodam normalmente. O teste que
prova isso (e que comando legítimo continua rodando) é `scripts/_lib/test_prompt_hooks_negacao.py`.

**O que a lista é e o que não é.** É uma rede contra erro e contra comando colado sem ler. **Não é uma
barreira** contra quem escreve o descritor: shell tem muitos jeitos de escrever o mesmo comando
(variável, `eval`, script chamado, `sh -c "$(curl ...)"`), e a lista só enxerga o texto do comando.
Contra descritor malicioso o controle é a revisão acima, não a lista.

Vale só para o caminho do Codex. No Claude Code os `promptHooks` rodam pelo próprio Claude Code, fora
deste hook.

## Chaves e tokens

Chave de API não fica em arquivo versionado nem em argumento de comando. Elas vêm do ambiente ou do
cofre e nunca são impressas. O token de primeiro acesso do painel é gerado na hora, em execução, por
gerador criptográfico (CSPRNG), e vale 30 minutos, uso único (comentado em `install.sh`).
