# Assinatura das versões do Prumo da Locadora

**Hoje as versões do Prumo da Locadora não são assinadas.** O `prumo atualizar` segue a `main` do repositório
oficial, `https://github.com/diegohoraadm-cpu/prumo-da-locadora`, e avisa na tela que não conferiu assinatura. É o
mesmo comportamento das versões anteriores, e não é defeito.

O código de conferência veio do projeto original e está pronto, só que adormecido: ele acorda quando o arquivo
`seguranca/assinatura/allowed_signers` existir no repositório. Por isso:

- **Nunca traga para cá a chave do projeto original.** Com ela no repositório, cada servidor passaria a aceitar só
  tag assinada pela chave do original. As nossas versões seriam recusadas e os alunos parariam de receber atualização.
- Sem a chave, `prumo atualizar --exigir-assinatura` recusa toda atualização, de propósito. Não use.

## O que a conferência faz quando estiver ligada

- Só instala tag `vX.Y.Z` com assinatura SSH feita pela chave gravada em `/etc/dgclaw/assinatura/allowed_signers`,
  fora do clone. Tag sem assinatura ou de outra chave é recusada, e não há opção para pular.
- Uma vez ativada, não volta atrás: se a chave gravada sumir, o comando recusa e pede a chave por fora.
- `--sem-baixar` instala o clone como está, sem conferir nada.

## Para ligar um dia (quem mantém o projeto)

É decisão do dono do projeto, porque depois disso **toda** versão precisa de tag assinada.

1. Gerar a chave no computador de quem assina, com senha forte. A parte privada nunca sai de lá:
   `ssh-keygen -t ed25519 -C "Prumo da Locadora releases" -f ~/.ssh/prumo_assinatura`
2. Publicar a impressão digital num canal nosso fora do GitHub.
3. Criar o arquivo com a parte pública e subir por PR, junto com a primeira tag assinada:
   `mkdir -p seguranca/assinatura && printf 'releases namespaces="git" %s\n' "$(cut -d' ' -f1,2 ~/.ssh/prumo_assinatura.pub)" > seguranca/assinatura/allowed_signers`
4. Passar a criar cada tag com `git tag -s`, conforme [RELEASE.md](RELEASE.md).

Se a chave privada vazar, os servidores precisam receber a chave nova por fora do GitHub (`--chave-assinatura`).
