'use strict';
// Máscara de segredos para o que vai do transcript para a tela (comando e resultado da trilha).
// Porte dos padrões de runner/src/mascara.ts (que protege a saída do terminal). O Web não conhece as
// variáveis de ambiente do agente, então aqui valem só os padrões de chave e as atribuições com cara
// de segredo (NOME_DA_CHAVE=valor, Authorization: ..., token de bot do Telegram).
// É defesa em profundidade: um segredo fora desses formatos passa. Por isso a trilha só mostra
// trechos curtos e fica fechada por padrão.

const OCULTO = '[segredo oculto]';

const PADROES = [
  /sk-ant-api03-[A-Za-z0-9_-]{90,}/g,
  /sk-[A-Za-z0-9]{20}T3BlbkFJ[A-Za-z0-9]{20}/g,
  /sk-proj-[A-Za-z0-9_-]{40,}/g,
  /sk-ant-[A-Za-z0-9_-]{20,}/g,
  /AIza[A-Za-z0-9_-]{35}/g,
  /ghp_[A-Za-z0-9]{36}/g,
  /github_pat_[A-Za-z0-9_]{22,}/g,
  /gho_[A-Za-z0-9]{36}/g,
  /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z]+ )?PRIVATE KEY-----|$)/g,
  /AKIA[A-Z0-9]{16}/g,
  /Bearer\s+[A-Za-z0-9._~+\/=-]{20,}/g,
  /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/g,
  /\b[a-z][a-z0-9+.\-]{0,20}:\/\/[^\s:/?#@'"<>]+:[^\s@/?#'"<>]+@[^\s'"<>]+/gi,
  /dgc_[A-Za-z0-9_-]{16,}/g,                                                 // chave de API do Prumo da Locadora
  /(?<![A-Za-z0-9_-])(?:(?!eyJ)[A-Za-z0-9_-])*eyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]*/g,                    // JWT
];

// Dados de pessoas e identificadores longos. Ficam fora de PADROES porque a trilha mostra comandos e
// saídas, onde data, id e contagem têm 10 dígitos e precisam continuar legíveis. O diagnóstico remoto
// usa mascararDados, que vale para o que sai da máquina do cliente.
const PADROES_DADOS = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g,                      // e-mail
  /\+\d{1,3}[\s.-]?\(?\d{2}\)?[\s.-]?\d{4,5}[\s.-]?\d{4}\b/g,                    // telefone com +
  /\(\d{2}\)\s?\d{4,5}-?\d{4}/g,                                               // (11) 99999-9999
  /\b\d{2}\s\d{4,5}-\d{4}\b/g,                                                // 11 99999-9999
  /\b\d{10,}\b/g,                                                            // 10+ dígitos seguidos
  /\b[0-9a-fA-F]{32,}\b/g,                                                    // hexadecimal longo (hash, token)
];

// NOME=valor, "nome": "valor", nome: valor, quando o nome sugere segredo. Mantém o nome, esconde o valor.
// Começa na palavra-chave (sem \w* antes dela): o prefixo do nome continua no texto e o custo deixa de crescer com o tamanho da linha.
// Aspas com barra na frente são JSON dentro de JSON: o valor vai até a aspa com o mesmo número de barras ou, sem ela, até o fim da linha.
// Cabeçalho Cookie/Set-Cookie, também como chave de JSON (`"Cookie": "..."`): o nome fica, o valor inteiro (vários pares separados por ';') sai escondido.
const COOKIE = /((?:Set-)?Cookie\\{0,8}["']?[ \t]{0,20}:\s{0,20}(?:\\\r?\n(?![^\r\n]*Cookie)[ \t]{0,200}(?=\S))?)[^\r\n]+(?:(?<=\S\\)\r?\n(?![^\r\n]*Cookie)[^\r\n]+){0,200}/gi;

// Authorization e Proxy-Authorization: o esquema e a credencial saem juntos. Esquema desconhecido ou valor em várias
// partes (Digest, por exemplo) esconde o resto da linha.
const AUTORIZACAO = /((?:Proxy-)?Authorization\\{0,8}["']?[ \t]{0,20}[:=]\s{0,20}(?:\\\r?\n(?![^\r\n]*Authorization)[ \t]{0,200}(?=\S))?\\{0,8}["']?)(?:\[segredo oculto\]|(?:Basic|Bearer|Token|Negotiate|NTLM|ApiKey|Bot)[ \t]{1,20}(?:\\\r?\n(?![^\r\n]*Authorization)[ \t]{0,200}(?=\S))?[A-Za-z0-9._~+\/=:$%{}-]+(?=\\{0,8}["'](?:[\s,;)\]}]|$)|[\s&;|]|$)|[A-Za-z0-9._~+\/=:$%{}-]+(?=\\{0,8}["'](?:[\s,;)\]}]|$)|[\r\n]|$)|[^\r\n"']+(?:(?<=\S\\)\r?\n(?![^\r\n]*Authorization)[^\r\n"']+){1,200}|[^\r\n]+)/gi;

// Nome com mais de 200 caracteres conta sempre como segredo: procurar a palavra-chave dentro dele custaria caro.
const NOME = /(?:(?:api[_-]?key|secret|token|passw(?:or)?d|senha|credential|auth)[A-Za-z0-9_.-]{0,200}|(?<![A-Za-z0-9_.-])[A-Za-z0-9_.-]{200,})\\{0,8}["']?\s*[=:]\s*/gi;
// Valor sem aspas. Barra no fim da linha emenda a seguinte, como no shell.
const FIM_VALOR = /[\s"'&;|]/g;
const ABRE_VALOR = /(\\{0,8})(["'])/y;
const PALAVRA_ABERTA = /[\s(=,](["'])[^\s"']{0,60}$/;

const COM_NOME = new Set([COOKIE, AUTORIZACAO]); // o nome fica no grupo 1, à vista

/** Onde acaba o valor que começa em `inicio`, ou -1 se não há valor. Sem expressão regular que repete: com um valor de vários
 *  MB ela estoura a pilha. Entre aspas, vai até a aspa que fecha, mesmo linhas abaixo, ou até o fim do texto. */
function fimDoValor(texto, inicio) {
  ABRE_VALOR.lastIndex = inicio;
  const abre = ABRE_VALOR.exec(texto);
  if (!abre) {
    if (texto.startsWith(OCULTO, inicio)) return inicio + OCULTO.length;
    let fim = inicio;
    for (;;) {
      FIM_VALOR.lastIndex = fim;
      const ate = FIM_VALOR.exec(texto)?.index ?? texto.length;
      if (ate === fim) return fim === inicio ? -1 : fim;
      fim = ate;
      const quebra = texto.startsWith('\r\n', ate) ? 2 : texto[ate] === '\n' ? 1 : 0;
      if (!quebra || texto[ate - 1] !== '\\' || ate + quebra >= texto.length || /[\s"'&;|]/.test(texto[ate + quebra])) return fim;
      fim = ate + quebra;
    }
  }
  const [marca, barras, aspa] = abre;
  const comeco = inicio + marca.length;
  if (!barras) {
    for (let i = comeco; i < texto.length; i++) {
      if (texto[i] === '\\') i++;
      else if (texto[i] === aspa) return i + 1;
    }
    return texto.length;
  }
  // Aspas com barra na frente são JSON dentro de JSON: fecha a aspa com o mesmo número de barras ou, sem ela, o fim da linha.
  // Linha emendada por barra continua o valor, até 100 delas: o limite mantém o custo proporcional ao tamanho.
  let linhas = 0;
  for (let i = comeco; i < texto.length; i++) {
    if (texto[i] === '\n' && (++linhas > 100 || !/\\\r?$/.test(texto.slice(Math.max(comeco, i - 2), i)))) return i;
    if (texto[i] !== aspa) continue;
    const de = i - barras.length;
    if (de >= comeco && texto.startsWith(barras, de) && texto[de - 1] !== '\\') return i + 1;
  }
  return texto.length;
}

/** Diz que aspa está aberta numa posição, lendo o texto uma vez só (as posições vêm em ordem). `porLinha` recomeça a cada linha. */
function leitorDeAspas(texto, porLinha) {
  let i = 0;
  let aberta = '';
  return (ate) => {
    for (; i < ate; i++) {
      const c = texto[i];
      if (c === '\\' && aberta !== "'") { i++; continue; }
      if (c === '\n' && porLinha) aberta = '';
      else if (aberta ? c === aberta : c === '"' || c === "'") aberta = aberta ? '' : c;
    }
    return aberta;
  };
}

/** Acha todos os trechos no texto original, junta os que se cruzam e só então troca, igual a runner/src/mascara-texto.ts: trocar
 *  uma regra por vez deixaria o primeiro `[segredo oculto]` quebrar o formato que a regra seguinte procura. */
function mascarar(texto) {
  if (texto == null) return '';
  const t = String(texto);
  const trechos = [];
  for (const regra of [...PADROES, ...COM_NOME]) {
    for (const m of t.matchAll(regra)) trechos.push([m.index + (COM_NOME.has(regra) ? m[1].length : 0), m.index + m[0].length]);
  }
  // NOME=valor: acha os nomes primeiro e lê o valor de cada um, então um nome dentro do valor do anterior também conta
  // (`token=x,senha: y`). Nome dentro de um trecho já lido não abre outro: o custo cresce com o tamanho, não com o quadrado.
  let lido = 0;
  const abertaNoTexto = leitorDeAspas(t, false);
  const abertaNaLinha = leitorDeAspas(t, true);
  for (const m of t.matchAll(NOME)) {
    const inicio = m.index + m[0].length;
    if (inicio < lido) continue;
    let duvida = false;
    // `grep "token=" arquivo`: esta aspa fecha a que abriu a palavra, não abre um valor. Só na forma inequívoca,
    // com a aspa ainda aberta contando do começo do texto e da linha;
    // na dúvida, esconde e lê também os nomes de dentro, porque a aspa que fecha o trecho pode ser a que abre outra senha.
    if (/^["'](?:[\s);|&]|$)/.test(t.slice(inicio, inicio + 2)) && !/["']/.test(m[0])) {
      const abriu = PALAVRA_ABERTA.exec(t.slice(Math.max(0, m.index - 80), m.index));
      if (abriu && abriu[1] === t[inicio]) {
        if ([abertaNoTexto(m.index), abertaNaLinha(m.index)].every((a) => a === t[inicio])) continue;
        duvida = true;
      }
    }
    const ate = fimDoValor(t, inicio);
    if (ate < 0) continue;
    // Valor emendado na linha de baixo: o nome que houver depois da emenda também conta, porque o valor desse pode ir além.
    // Sem aspas, basta olhar a última linha: as do meio não têm aspa, então nenhum valor de lá vai além deste.
    const valor = t.slice(inicio, ate);
    const quebra = /^["']/.test(valor) ? -1 : /^\\+["']/.test(valor) ? valor.indexOf('\n') : valor.lastIndexOf('\n');
    lido = duvida ? inicio + 1 : quebra < 0 ? ate : inicio + quebra + 1;
    trechos.push([inicio, ate]);
  }
  trechos.sort((a, b) => a[0] - b[0]);
  let r = '';
  let fim = 0;
  for (const [de, ate] of trechos) {
    if (de >= fim) r += t.slice(fim, de) + OCULTO;
    fim = Math.max(fim, ate);
  }
  return r + t.slice(fim);
}

/** mascarar + e-mails, telefones e hexadecimais longos. */
function mascararDados(texto) {
  let r = mascarar(texto);
  for (const p of PADROES_DADOS) { p.lastIndex = 0; r = r.replace(p, OCULTO); }
  return r;
}

// O runner aplica as mesmas regras ao cartão de permissão (runner/src/mascara-texto.ts), e um teste de lá compara as listas.
const REGRAS = [...PADROES, COOKIE, AUTORIZACAO, NOME, FIM_VALOR, ABRE_VALOR];

module.exports = { mascarar, mascararDados, OCULTO, REGRAS };
