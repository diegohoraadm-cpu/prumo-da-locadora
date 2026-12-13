# Contrato de saída: gemini-gratuito

Tirado do `SKILL.md` desta skill, sem acréscimo. Em dúvida, vale o `SKILL.md`.

## Recebe

Usada quando o dono diz "conectar o Gemini", "chave do Gemini", "analisa esse vídeo", "o que acontece nesse vídeo", "resume esse vídeo do YouTube", "assiste esse vídeo pra mim", ou manda um vídeo ou link de vídeo para ser analisado. Também faz o QA dos vídeos que o próprio agente gerou, quando o dono diz "faz QA desse vídeo", "pede pro Gemini avaliar", "confere o vídeo", ou antes de entregar um MP4 criado por código.

## Devolve

Conecta o Gemini (chave gratuita do Google AI Studio) e habilita a análise de vídeos.

## Nunca faz

- A chave vem do ambiente (GEMINI_API_KEY, gravada pelo cofre) e nunca é impressa.
- A chave nunca aparece em mensagem, comando ou log.
- A chave nunca é colada no chat.
