// Máscara do texto que vai para uma tela de decisão (o cartão de permissão): os valores conhecidos do agente e as
// mesmas regras de web/lib/mascara.js. O runner publica esse texto antes de o Web mascarar, então as duas listas têm
// que ser iguais: mascara-texto.test.ts reprova se uma mudar sem a outra. A máscara do terminal (mascara.ts) é outra,
// porque trabalha em fluxo.
// É melhor esforço: um segredo que não está no cofre nem nesses formatos (`--senha-tal valor`, por exemplo) aparece.
import { OCULTO, trechosConhecidos } from "./mascara.js";

// O nome do bloco vai em duas partes para este arquivo não parecer conter uma chave.
const PEM = "(?:[A-Z]+ )?PRIVATE " + "KEY-----";

const PADROES: RegExp[] = [
  /sk-ant-api03-[A-Za-z0-9_-]{90,}/g,
  /sk-[A-Za-z0-9]{20}T3BlbkFJ[A-Za-z0-9]{20}/g,
  /sk-proj-[A-Za-z0-9_-]{40,}/g,
  /sk-ant-[A-Za-z0-9_-]{20,}/g,
  /AIza[A-Za-z0-9_-]{35}/g,
  /ghp_[A-Za-z0-9]{36}/g,
  /github_pat_[A-Za-z0-9_]{22,}/g,
  /gho_[A-Za-z0-9]{36}/g,
  new RegExp(`-----BEGIN ${PEM}[\\s\\S]*?(?:-----END ${PEM}|$)`, "g"),
  /AKIA[A-Z0-9]{16}/g,
  /Bearer\s+[A-Za-z0-9._~+\/=-]{20,}/g,
  /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/g,
  /\b[a-z][a-z0-9+.\-]{0,20}:\/\/[^\s:/?#@'"<>]+:[^\s@/?#'"<>]+@[^\s'"<>]+/gi,
  /dgc_[A-Za-z0-9_-]{16,}/g,
  /(?<![A-Za-z0-9_-])(?:(?!eyJ)[A-Za-z0-9_-])*eyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]*/g,
];
const COOKIE = /((?:Set-)?Cookie\\{0,8}["']?[ \t]{0,20}:\s{0,20}(?:\\\r?\n(?![^\r\n]*Cookie)[ \t]{0,200}(?=\S))?)[^\r\n]+(?:(?<=\S\\)\r?\n(?![^\r\n]*Cookie)[^\r\n]+){0,200}/gi;
const AUTORIZACAO = /((?:Proxy-)?Authorization\\{0,8}["']?[ \t]{0,20}[:=]\s{0,20}(?:\\\r?\n(?![^\r\n]*Authorization)[ \t]{0,200}(?=\S))?\\{0,8}["']?)(?:\[segredo oculto\]|(?:Basic|Bearer|Token|Negotiate|NTLM|ApiKey|Bot)[ \t]{1,20}(?:\\\r?\n(?![^\r\n]*Authorization)[ \t]{0,200}(?=\S))?[A-Za-z0-9._~+\/=:$%{}-]+(?=\\{0,8}["'](?:[\s,;)\]}]|$)|[\s&;|]|$)|[A-Za-z0-9._~+\/=:$%{}-]+(?=\\{0,8}["'](?:[\s,;)\]}]|$)|[\r\n]|$)|[^\r\n"']+(?:(?<=\S\\)\r?\n(?![^\r\n]*Authorization)[^\r\n"']+){1,200}|[^\r\n]+)/gi;
// Nome com mais de 200 caracteres conta sempre como segredo: procurar a palavra-chave dentro dele custaria caro.
const NOME = /(?:(?:api[_-]?key|secret|token|passw(?:or)?d|senha|credential|auth)[A-Za-z0-9_.-]{0,200}|(?<![A-Za-z0-9_.-])[A-Za-z0-9_.-]{200,})\\{0,8}["']?\s*[=:]\s*/gi;
// Valor sem aspas. Barra no fim da linha emenda a seguinte, como no shell.
const FIM_VALOR = /[\s"'&;|]/g;
const ABRE_VALOR = /(\\{0,8})(["'])/y;
const PALAVRA_ABERTA = /[\s(=,](["'])[^\s"']{0,60}$/;

export const REGRAS: RegExp[] = [...PADROES, COOKIE, AUTORIZACAO, NOME, FIM_VALOR, ABRE_VALOR];

/** Onde acaba o valor que começa em `inicio`, ou -1 se não há valor. Sem expressão regular que repete: com um valor de vários
 *  MB ela estoura a pilha. Entre aspas, vai até a aspa que fecha, mesmo linhas abaixo, ou até o fim do texto. */
function fimDoValor(texto: string, inicio: number): number {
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
      const quebra = texto.startsWith("\r\n", ate) ? 2 : texto[ate] === "\n" ? 1 : 0;
      if (!quebra || texto[ate - 1] !== "\\" || ate + quebra >= texto.length || /[\s"'&;|]/.test(texto[ate + quebra])) return fim;
      fim = ate + quebra;
    }
  }
  const [marca, barras, aspa] = abre;
  const comeco = inicio + marca.length;
  if (!barras) {
    for (let i = comeco; i < texto.length; i++) {
      if (texto[i] === "\\") i++;
      else if (texto[i] === aspa) return i + 1;
    }
    return texto.length;
  }
  // Aspas com barra na frente são JSON dentro de JSON: fecha a aspa com o mesmo número de barras ou, sem ela, o fim da linha.
  // Linha emendada por barra continua o valor, até 100 delas: o limite mantém o custo proporcional ao tamanho.
  let linhas = 0;
  for (let i = comeco; i < texto.length; i++) {
    if (texto[i] === "\n" && (++linhas > 100 || !/\\\r?$/.test(texto.slice(Math.max(comeco, i - 2), i)))) return i;
    if (texto[i] !== aspa) continue;
    const de = i - barras.length;
    if (de >= comeco && texto.startsWith(barras, de) && texto[de - 1] !== "\\") return i + 1;
  }
  return texto.length;
}

/** Diz que aspa está aberta numa posição, lendo o texto uma vez só (as posições vêm em ordem). `porLinha` recomeça a cada linha. */
function leitorDeAspas(texto: string, porLinha: boolean) {
  let i = 0;
  let aberta = "";
  return (ate: number): string => {
    for (; i < ate; i++) {
      const c = texto[i];
      if (c === "\\" && aberta !== "'") { i++; continue; }
      if (c === "\n" && porLinha) aberta = "";
      else if (aberta ? c === aberta : c === '"' || c === "'") aberta = aberta ? "" : c;
    }
    return aberta;
  };
}

/** Onde a máscara esconde o texto: [início, fim), em ordem e sem cruzar. Acha todos os trechos no texto original e junta os
 *  que se cruzam: trocar um por vez deixaria o primeiro `[segredo oculto]` quebrar o formato que a regra seguinte procura. */
export function trechosOcultos(texto: string, conhecidos: Iterable<string>): [number, number][] {
  const trechos = trechosConhecidos(texto, conhecidos);
  // Cookie e autorização têm o nome no grupo 1, que continua à vista.
  for (const regra of [...PADROES, COOKIE, AUTORIZACAO]) {
    const temNome = regra === COOKIE || regra === AUTORIZACAO;
    for (const m of texto.matchAll(regra)) trechos.push([m.index + (temNome ? m[1].length : 0), m.index + m[0].length]);
  }
  // NOME=valor: acha os nomes primeiro e lê o valor de cada um, então um nome dentro do valor do anterior também conta
  // (`token=x,senha: y`). Nome dentro de um trecho já lido não abre outro: o custo cresce com o tamanho, não com o quadrado.
  let lido = 0;
  const abertaNoTexto = leitorDeAspas(texto, false);
  const abertaNaLinha = leitorDeAspas(texto, true);
  for (const m of texto.matchAll(NOME)) {
    const inicio = m.index + m[0].length;
    if (inicio < lido) continue;
    let duvida = false;
    // `grep "token=" arquivo`: esta aspa fecha a que abriu a palavra, não abre um valor. Só na forma inequívoca,
    // com a aspa ainda aberta contando do começo do texto e da linha;
    // na dúvida, esconde e lê também os nomes de dentro, porque a aspa que fecha o trecho pode ser a que abre outra senha.
    if (/^["'](?:[\s);|&]|$)/.test(texto.slice(inicio, inicio + 2)) && !/["']/.test(m[0])) {
      const abriu = PALAVRA_ABERTA.exec(texto.slice(Math.max(0, m.index - 80), m.index));
      if (abriu && abriu[1] === texto[inicio]) {
        if ([abertaNoTexto(m.index), abertaNaLinha(m.index)].every((a) => a === texto[inicio])) continue;
        duvida = true;
      }
    }
    const ate = fimDoValor(texto, inicio);
    if (ate < 0) continue;
    // Valor emendado na linha de baixo: o nome que houver depois da emenda também conta, porque o valor desse pode ir além.
    // Sem aspas, basta olhar a última linha: as do meio não têm aspa, então nenhum valor de lá vai além deste.
    const valor = texto.slice(inicio, ate);
    const quebra = /^["']/.test(valor) ? -1 : /^\\+["']/.test(valor) ? valor.indexOf("\n") : valor.lastIndexOf("\n");
    lido = duvida ? inicio + 1 : quebra < 0 ? ate : inicio + quebra + 1;
    trechos.push([inicio, ate]);
  }
  trechos.sort((a, b) => a[0] - b[0]);
  const juntos: [number, number][] = [];
  for (const [de, ate] of trechos) {
    const ultimo = juntos.at(-1);
    if (ultimo && de < ultimo[1]) ultimo[1] = Math.max(ultimo[1], ate);
    else juntos.push([de, ate]);
  }
  return juntos;
}

export function mascararTexto(texto: string, conhecidos: Iterable<string>): string {
  let r = "";
  let fim = 0;
  for (const [de, ate] of trechosOcultos(texto, conhecidos)) {
    r += texto.slice(fim, de) + OCULTO;
    fim = ate;
  }
  return r + texto.slice(fim);
}
