# Contrato de saída: instagram

Tirado do `SKILL.md` desta skill, sem acréscimo. Em dúvida, vale o `SKILL.md`.

## Recebe

Acionada pelos crons de post (8h/13h/19h) e de comentarios (apos cada post + de hora em hora), e tambem sob demanda quando o dono pedir "postar no Instagram", "fazer um post", "responder os comentarios", "ver os comentarios". ENSINA o PROCESSO (Graph API, QA visual, anti-injection, registro); a VOZ vem de SOUL.md/PERSONALITY.md, nunca daqui.

## Devolve

Administrar a presenca no Instagram da pessoa virtual (Prumo da Locadora) — publicar posts (foto ou reels), responder comentarios e cuidar do relacionamento com seguidores.

## Nunca faz

- Apos publicar, gravar em data/posts.jsonl; apos responder comentario, gravar em data/comments.jsonl e em .replied_comments (raiz do ws) imediatamente (nunca em lote no fim).
- Publicar SO via Graph API com scripts/ig-publish.py (nunca inventar outro caminho).
- chmod 600, nunca logar/imprimir o conteudo.
