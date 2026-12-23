<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-escuro.png">
    <img src="docs/assets/banner-claro.png" alt="Prumo da Locadora, da LocaAção: o assistente de IA da sua locadora, no seu servidor." width="100%">
  </picture>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/github/license/diegohoraadm-cpu/prumo-da-locadora?label=licen%C3%A7a&style=flat" alt="Licença MIT"></a>
</p>

## O que é

O Prumo da Locadora é um assistente de IA que trabalha para o dono de locadora, num servidor que é seu.
Você conversa com ele pelo navegador ou pelo Telegram, ele lembra do que você disse, organiza tarefas e
cria outros assistentes para funções da loja (comercial, financeiro, manutenção), cada um isolado no
próprio espaço.

Ele usa a sua assinatura do Claude (ou do Codex), então não há chave de API para pagar à parte. Seus
dados ficam no seu servidor.

Feito pela **LocaAção** para os locadores da Escola do Locador, a partir do
[DG Claw](https://github.com/DGatoM/DG-Claw), de DG Medeiros (licença MIT). O crédito completo está em
[NOTICE.md](NOTICE.md).

## Antes da instalação: 3 coisas prontas

1. **Servidor (VPS)** com Ubuntu 24.04 puro, sem painel: a Hostinger KVM 2 serve (o mínimo é 2 GB de
   memória e 15 GB livres, com as portas 80 e 443 livres). Guarde a senha de root.
2. **Assinatura do Claude** ativa (Pro ou superior), com login e senha em mãos.
3. **Bot do Telegram** criado no @BotFather (`/newbot`), com o token guardado. Opcional: dá para começar
   só pelo navegador.

## Instalação, passo a passo

Os comandos vão no terminal do servidor, um bloco de cada vez.

**Passo 1. Entrar no servidor.** No painel da Hostinger, abra a VPS e use o **Terminal do navegador**.
Ou, no computador:

```sh
ssh root@IP-DO-SEU-SERVIDOR
```

**Passo 2. Instalar o Claude Code.** Cole as duas linhas, uma de cada vez:

```sh
curl -fsSL https://claude.ai/install.sh | bash
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc && source ~/.bashrc
```

**Passo 3. Entrar na sua assinatura do Claude.** Rode `claude`, escolha o tema, escolha entrar com a
assinatura, abra o link no navegador do computador, faça o login e cole o código de volta no terminal.
Quando ele abrir a conversa, saia com `/exit`.
```sh
claude
```

**Passo 4. Instalar o Prumo da Locadora.** Troque `seunome` pelo usuário que você quer usar no painel:

```sh
apt install -y git
git clone https://github.com/diegohoraadm-cpu/prumo-da-locadora
cd prumo-da-locadora
sudo ./install.sh --usuario seunome --com-imagem
```

O instalador mostra cada etapa em português. No fim aparecem o **endereço do painel**, o **usuário** e
um **link de primeiro acesso**. Pode rodar de novo sem estragar nada.

**Passo 5. Criar a senha.** Abra o link de primeiro acesso no navegador (vale 30 minutos e uma vez só) e
cadastre uma senha de pelo menos 12 caracteres. Você entra direto no chat do **Admin**. Se o link
vencer: `sudo prumo primeiro-acesso`.

**Passo 6. Criar o seu assistente.** No card do Admin, toque em **Quero criar meu primeiro agente**,
digite o nome e toque em **Continuar**. Preencha a função e o tom e toque em **Criar meu agente**.
Quando aparecer **Conectar minha assinatura**, toque nele: abre a página do assistente. Lá, toque em
**Conectar minha conta** e faça o login (é a mesma assinatura do passo 3, agora dentro do assistente).
Volte ao Admin e toque em **Já entrei. Pode testar.**

**Passo 7. Ligar o Telegram.** Abra a conversa com o **seu assistente** (não com o Admin) e mande uma
mensagem só com o token do bot, sem nenhuma palavra junto. O painel guarda o token em segredo e mostra só
o final dele. Em seguida abra o bot no Telegram do celular, toque em **Iniciar**, mande "oi" e avise o
assistente: ele confirma que é você
(só o seu Telegram fica liberado) e liga o canal.

Travou em algum passo? Veja [Se algo der errado](#se-algo-der-errado). O guia técnico completo, com cada
opção do instalador, está em [INSTALL.md](INSTALL.md).

### Instalar numa VPS que já tem nginx (ou outro proxy)

Se o servidor já usa as portas 80 e 443, instale atrás do proxy que você já tem:

```sh
sudo ./install.sh --usuario maria --dominio painel.minhaempresa.com.br --proxy-existente --faixa-rede 10.91.0.0/16
```

Nesse modo o instalador não instala o Caddy nem mexe no ufw. O Prumo da Locadora escuta só em `127.0.0.1:8300`
(ou na porta de `--porta-painel`) e, no fim, o instalador imprime o trecho pronto para o nginx e as linhas
para um túnel da Cloudflare. O domínio é obrigatório, e o modo fica guardado para as próximas execuções e
para `sudo prumo atualizar`. Quem já tem podman ou docker no servidor deve usar `--faixa-rede` (sugestão:
`10.91.0.0/16`) para os agentes não disputarem IPs com outras redes. Os detalhes estão em
[INSTALL.md](INSTALL.md#instalar-numa-vps-que-já-tem-nginx-ou-outro-proxy).

## O que ele faz

- **Admin**: cria e administra os outros assistentes por conversa, e cuida do servidor.
- **Um espaço por assistente**: cada um tem os próprios arquivos e o próprio cofre de senhas, sem enxergar os outros.
- **Memória**: acha o que você disse pelo sentido, mesmo com outras palavras.
- **Mesa de tarefas**: uma tela com o que cada assistente está fazendo, o que travou e o que espera por você.
- **Canais**: chat no navegador, Telegram e, se quiser, WhatsApp ([docs/CANAL-WHATSAPP.md](docs/CANAL-WHATSAPP.md)).
- **Modo escondido**: esconde nomes, valores e senhas da tela para mostrar uma conversa sem expor dados.
- **Saúde e emergência**: o painel confere se cada assistente está respondendo, a Sentinela avisa você no celular e no Telegram quando um deles para (e tenta consertar sozinha), e há um roteiro de socorro ([docs/EMERGENCIA.md](docs/EMERGENCIA.md)).
- **Manual**: o que o Prumo da Locadora faz e como se usa, página por página, aberto pelo painel em ☰ > Manual ([docs/manual/README.md](docs/manual/README.md)).
- **Provedores**: Claude Code ou Codex, escolhidos na instalação ([docs/PROVEDORES.md](docs/PROVEDORES.md)).
- **Mesa de tarefas**: uma tela com o que cada agente faz, o que travou e o que espera por você ([docs/MESA-DE-TAREFAS.md](docs/MESA-DE-TAREFAS.md)).
- **Memória semântica**: o agente acha o que você disse pelo sentido, mesmo com outras palavras ([docs/MEMORIA-SEMANTICA.md](docs/MEMORIA-SEMANTICA.md)).
- **Canais**: o chat do painel vem pronto; o WhatsApp é um canal opcional ([docs/CANAL-WHATSAPP.md](docs/CANAL-WHATSAPP.md)).
- **Modo escondido**: mascara nomes, valores e chaves na tela para mostrar uma conversa sem expor dados ([docs/MODO-ESCONDIDO.md](docs/MODO-ESCONDIDO.md)).
- **Saúde e modo seguro**: o painel confere se cada agente está respondendo, não só de pé ([docs/SAUDE-E-MODO-SEGURO.md](docs/SAUDE-E-MODO-SEGURO.md)).
- **Emergência**: roteiro de socorro para quando um agente para ou fica estranho ([docs/EMERGENCIA.md](docs/EMERGENCIA.md)).
- **Projeto de cliente**: o Prumo da Locadora oficial na VPS do cliente, com acesso temporário do suporte por chave SSH ([docs/PROJETO-DE-CLIENTE.md](docs/PROJETO-DE-CLIENTE.md)).
- **Entrega de cliente**: checklist e smoke test (`/opt/dgclaw/app/scripts/smoke-entrega.sh`) para conferir a VPS antes de entregar ([docs/ENTREGA-CLIENTE.md](docs/ENTREGA-CLIENTE.md)).

## Se algo der errado

- **"não acho o comando claude"**: rode de novo a segunda linha do passo 2 e repita o passo 4.
- **Aviso "não achei o Claude nem o Codex logado"**: o instalador termina, mas o Admin não vai responder. Faça o passo 3 e repita o passo 4.
- **Porta 80 ou 443 ocupada**: o servidor já tem outro sistema (Easypanel, por exemplo). Use uma VPS nova, com Ubuntu puro.
- **O painel não abre em HTTPS**: espere 2 minutos; se continuar, confira no painel da Hostinger se as portas 80 e 443 estão liberadas.
- **Criar o primeiro assistente demora**: na primeira vez ele prepara a imagem (de 10 a 20 minutos). A tela acompanha; não repita a instalação.

## Segurança, em uma linha cada

- Só o HTTPS e o acesso SSH ficam abertos na internet; o resto roda dentro do servidor.
- Senha guardada só como hash, com limite de tentativas; as chaves do cofre nunca aparecem inteiras.
- Cada assistente começa com poderes limitados (o Gmail nasce só lendo) e você libera aos poucos.
- Limite conhecido: quem tem a senha de root do servidor enxerga tudo. Guarde essa senha.

Detalhes em [docs/SEGURANCA.md](docs/SEGURANCA.md). Para relatar uma falha, veja o [SECURITY.md](SECURITY.md).

## Atualizar e fazer backup

Peça ao Admin: **"atualiza o Prumo da Locadora"**. Ele faz um backup datado, baixa a versão nova e
confere que senha, memória, conversas e cofres continuam iguais. No terminal, o mesmo é
`sudo prumo atualizar` (`--simular` mostra antes, `--voltar <backup>` desfaz). Passo a passo em
[docs/ATUALIZAR.md](docs/ATUALIZAR.md).

## Como funciona por dentro

O navegador chega ao Caddy (portas 80 e 443, HTTPS), que entrega o Prumo da Locadora em `127.0.0.1`. (Com
`--proxy-existente`, quem faz esse papel é o seu nginx ou túnel.) O Prumo da Locadora
autentica você e encaminha cada mensagem ao **runner** correto, que mantém viva a sessão do Claude Code ou
do Codex. O runner do Admin roda no servidor; o de cada agente roda dentro do container do agente. As
respostas voltam pelo mesmo caminho para o chat. A descrição completa está em
[docs/ARQUITETURA.md](docs/ARQUITETURA.md).

```mermaid
flowchart LR
  N[Navegador] -->|HTTPS| C[Caddy]
  C --> W[Painel]
  W --> RA[Admin]
  W --> RG[Seus assistentes]
  RA --> M1[Claude Code no servidor]
  RG --> M2[Claude Code no espaço de cada um]
  T[Telegram] <-->|o assistente busca as mensagens| RG
```

## Licença

MIT. Veja [LICENSE](LICENSE) e [NOTICE.md](NOTICE.md). Prumo da Locadora é uma adaptação da LocaAção
sobre o DG Claw, de DG Medeiros.
