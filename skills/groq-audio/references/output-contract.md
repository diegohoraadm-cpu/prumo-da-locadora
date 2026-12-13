# Contrato de saída: groq-audio

Tirado do `SKILL.md` desta skill, sem acréscimo. Em dúvida, vale o `SKILL.md`.

## Recebe

Usada quando o dono diz "conectar a Groq", "quero falar por áudio", "liga o microfone", "transcrever áudio", "mandar áudio pro agente", "chave da Groq", ou escolhe a opção 1 do primeiro oi.

## Devolve

Conecta a Groq (chave gratuita) para o aluno falar com o agente por áudio e para transcrever áudios.

## Nunca faz

- A chave vem do ambiente (GROQ_API_KEY, gravada pelo cofre) ou da entrada padrão (--stdin) e nunca é impressa.
- A chave nunca aparece em mensagem minha, em comando ou em log.
- A chave nunca é colada no chat.
