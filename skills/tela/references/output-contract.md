# Contrato de saída: tela

Tirado do `SKILL.md` desta skill, sem acréscimo. Em dúvida, vale o `SKILL.md`.

## Recebe

Use quando travar em login de um sistema (site pede usuário e senha, código 2FA, captcha, "confirme que é você"), quando o dono mandar uma senha na conversa, quando for automatizar um site em que o dono já está logado, quando o dono disser "abre a tela", "faz o login pra mim", "usa o meu Chrome". Nunca pede senha na conversa.

## Devolve

Como o agente usa a Tela, o navegador de verdade com tela que o dono abre pelo menu do agente na conversa (e pela aba Tela do painel).

## Nunca faz

- A senha nunca passa pela conversa.
- Não fecho o Chrome (browser.close(), pkill chrome, systemctl stop dgclaw-tela-chrome).
- Não apago ~/.tela-chrome: são os logins do dono.
- Não abro Chromium headless com outro perfil para sites que exigem login.
- Não digito senha por automação, mesmo que eu a conheça de outro lugar.
- Não exponho as portas da Tela (5901, 6080, 9222) nem peço para abrir firewall.
