# Contrato de saída: instagram

Tirado do `SKILL.md` desta skill, sem acréscimo. Em dúvida, vale o `SKILL.md`.

## Recebe

Acionada pelos crons de post (8h/13h/19h) e de comentarios (apos cada post + de hora em hora), e tambem sob demanda quando o dono pedir "postar no Instagram", "fazer um post", "responder os comentarios", "ver os comentarios". ENSINA o PROCESSO (Graph API, QA visual, anti-injection, registro); a VOZ vem de SOUL.md/PERSONALITY.md, nunca daqui.

## Devolve

Administrar a presenca no Instagram da pessoa virtual (Prumo da Locadora) — publicar posts (foto ou reels), responder comentarios e cuidar do relacionamento com seguidores.

## Nunca faz

- Publicar SO via Graph API com scripts/ig-publish.py (nunca inventar outro caminho).
- Token e cookies sao segredos: chmod 600, nunca logar/imprimir o conteudo.
