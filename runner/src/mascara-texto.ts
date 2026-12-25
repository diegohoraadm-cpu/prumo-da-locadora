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
const COOKIE = /((?:Set-)?Cookie\\{0,8}["']?[ \t]{0,20}:\s{0,20})[^\r\n]+/gi;
const AUTORIZACAO = /((?:Proxy-)?Authorization\\{0,8}["']?[ \t]{0,20}[:=]\s{0,20}\\{0,8}["']?)(?:\[segredo oculto\]|(?:Basic|Bearer|Token|Negotiate|NTLM|ApiKey|Bot)[ \t]{1,20}[A-Za-z0-9._~+\/=:$%{}-]+(?=\\{0,8}["'](?:[\s,;)\]}]|$)|[\s&;|]|$)|[A-Za-z0-9._~+\/=:$%{}-]+(?=\\{0,8}["'](?:[\s,;)\]}]|$)|[\r\n]|$)|[^\r\n]+)/gi;
// Nome com mais de 200 caracteres conta sempre como segredo: procurar a palavra-chave dentro dele custaria caro.
// O valor entre aspas vai até a aspa que fecha, mesmo linhas abaixo, ou até o fim do texto.
const NOME = /(?:(?:api[_-]?key|secret|token|passw(?:or)?d|senha|credential|auth)[A-Za-z0-9_.-]{0,200}|(?<![A-Za-z0-9_.-])[A-Za-z0-9_.-]{200,})\\{0,8}["']?\s*[=:]\s*/gi;
const VALOR = /\[segredo oculto\]|(?<barras>\\{1,8})(?<aspa>["'])(?:[^\n]*?(?<!\\)\k<barras>\k<aspa>|[^\n]*)|"(?:[^"\\]+|\\[\s\S])*(?:"|\\?$)|'(?:[^'\\]+|\\[\s\S])*(?:'|\\?$)|[^\s"'&;|]+/giy;
const PALAVRA_ABERTA = /[\s(=,](["'])[^\s"']{0,60}$/;

export const REGRAS: RegExp[] = [...PADROES, COOKIE, AUTORIZACAO, NOME, VALOR];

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
  for (const m of texto.matchAll(NOME)) {
    const inicio = m.index + m[0].length;
    if (inicio < lido) continue;
    // `grep "token=" arquivo`: esta aspa fecha a que abriu a palavra, não abre um valor. Só na forma inequívoca; na dúvida, esconde.
    if (/^["'](?:[\s);|&]|$)/.test(texto.slice(inicio, inicio + 2)) && !/["']/.test(m[0])) {
      const abriu = PALAVRA_ABERTA.exec(texto.slice(Math.max(0, m.index - 80), m.index));
      if (abriu && abriu[1] === texto[inicio]) continue;
    }
    VALOR.lastIndex = inicio;
    const valor = VALOR.exec(texto);
    if (!valor) continue;
    lido = inicio + valor[0].length;
    trechos.push([inicio, lido]);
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
