// O texto que o cartão de permissão mostra. É montado aqui, já mascarado: a entrada bruta da ferramenta não entra no
// estado nem na lista de pedidos.
import { mascararTexto } from "../mascara-texto.js";

export interface TextoDoCartao {
  titulo: string;
  comando: string;
  pasta: string;
  /** O cartão diz o que vai acontecer? Se não, só o dono decide. */
  completo: boolean;
}

const TITULO_MAX = 140;
const COMANDO_MAX = 8_000;
const PASTA_MAX = 500;
const PARTE_OCULTA = "(há um trecho escondido aqui, por parecer senha ou chave. Se você não sabe o que é, negue e peça ao agente para explicar ou refazer sem ele)\n";
const GRANDE_DEMAIS = "(texto grande demais para mostrar aqui)";
const TEXTO_MAX = 64_000;
const DISFARCE = "(há caracteres invisíveis neste pedido, trocados aqui por uma marca. Leia até o fim)\n";
const WINDOWS = "(este comando tem fim de linha do Windows e pode rodar diferente do que aparece aqui)\n";
const VAZIO = "(há um espaço vazio grande neste pedido, trocado aqui por uma marca. Leia até o fim)\n";
const SEM_PASTA = "(a pasta de trabalho não foi informada: este pedido pode mexer em outro lugar)\n";
const FORA_DO_SANDBOX = "(executar fora do sandbox)\n";

const texto = (v: unknown): string => (typeof v === "string" ? v : "");
const umaLinha = (v: string): string => v.replace(/\s+/g, " ").trim();

// Controle, direção do texto, largura zero e letras vazias (o que junta partes de um emoji pode): não aparecem na tela ou mostram o comando em outra ordem.
// eslint-disable-next-line no-control-regex
const INVISIVEIS = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u180b-\u180e\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u2069\u2800\u3164\ufeff\uffa0\u{e0000}-\u{e01ef}]|\u200d(?!\p{Extended_Pictographic})/gu;

const codigo = (c: string): string => `\\u${c.codePointAt(0)!.toString(16).padStart(4, "0")}`;
/** Mostra o que a tela não mostraria. Num vazio grande, o espaço que não é o comum também: para o shell ele faz parte do nome. */
const semInvisivel = (v: string): string =>
  v.replace(/\r\n/g, "\n").replace(INVISIVEIS, codigo).replace(/[^\S\n]{40,}|\n(?:[^\S\n]*\n){4,}/g, (e) => e.replace(/[^ \t\n]/g, codigo));
/** Encurta o vazio que empurraria o resto para fora da área visível. A marca diz o tamanho, então o cartão continua completo. */
const semVazio = (v: string): string =>
  v
    .replace(/\n(?:[^\S\n]*\n){4,}/g, (e) => `\n(${e.split("\n").length - 2} linhas em branco)\n`)
    .replace(/[^\S\n]{40,}/g, (e) => ` (${e.length} espaços) `);
const semDisfarce = (v: string): string => semVazio(semInvisivel(v));

export function textoDoCartao(ferramenta: string, toolInput: unknown, cwd: unknown, segredos: string[]): TextoDoCartao {
  // Máscara antes do corte: cortar primeiro deixaria metade de um segredo à mostra.
  // Texto enorme nem passa por ela: o runner atende uma coisa por vez, e o cartão o cortaria de qualquer jeito.
  const oculta = (v: string): string => (v.length > TEXTO_MAX ? GRANDE_DEMAIS : mascararTexto(v, segredos));
  const curto = (v: string, max: number): string => (v.length > max ? `${v.slice(0, max - 1)}…` : v);
  const pasta = oculta(texto(cwd));
  // Recebe o texto bruto e só aqui o esconde e corta. Qualquer trecho escondido ou cortado deixa o cartão incompleto: pode ter
  // levado um destino ou parte da operação. Os avisos vêm na frente para nunca cair no corte.
  // Sem a pasta, um comando ou um caminho relativo pode atingir outro lugar: avisa e fica incompleto.
  const temPasta = texto(cwd).startsWith("/");
  const cartao = (titulo: string, bruto: string, alcance = "", dependeDaPasta = true): TextoDoCartao => {
    const semPasta = dependeDaPasta && !temPasta;
    const mascarado = oculta(bruto);
    const legivel = semInvisivel(mascarado);
    const disfarce = legivel !== mascarado.replace(/\r\n/g, "\n");
    const visivel = semVazio(legivel);
    // O `\r` muda o que o shell roda: `\` antes dele não emenda a linha, e um `cd` com ele falha.
    const windows = bruto.includes("\r\n");
    const pastaVisivel = curto(semDisfarce(pasta), PASTA_MAX);
    const corpo = (disfarce ? DISFARCE : "") + (windows ? WINDOWS : "") + (visivel !== legivel ? VAZIO : "") + visivel;
    // O Web passa a máscara de novo no texto pronto, e a marca do vazio pode mudar o que ela acha: o que sumiria lá já some aqui, com aviso.
    const final = mascararTexto(corpo, segredos);
    const escondeu = mascarado !== bruto || pasta !== texto(cwd) || final !== corpo || mascararTexto(pastaVisivel, segredos) !== pastaVisivel;
    const comando = (semPasta ? SEM_PASTA : "") + alcance + (escondeu ? PARTE_OCULTA : "") + final;
    return {
      titulo: curto(umaLinha(semDisfarce(oculta(titulo))), TITULO_MAX),
      comando: comando.length > COMANDO_MAX ? `${comando.slice(0, COMANDO_MAX)}… (cortado)` : comando,
      pasta: pastaVisivel,
      completo: !escondeu && !disfarce && !windows && !semPasta && comando.length <= COMANDO_MAX && pasta.length <= PASTA_MAX,
    };
  };
  const i = (typeof toolInput === "object" && !Array.isArray(toolInput) ? toolInput : {}) as Record<string, unknown>;
  if (ferramenta === "Bash" && texto(i.command).trim()) {
    const bruto = texto(i.command);
    // Aprovar fora do sandbox libera mais do que o mesmo comando confinado.
    return cartao(texto(i.description).trim() || bruto, bruto, i.dangerouslyDisableSandbox === true ? FORA_DO_SANDBOX : "");
  }
  if (["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(ferramenta)) {
    // Só o arquivo e o tamanho: o texto pode trazer uma senha sem nome ao lado, que a máscara não reconhece. Como duas mudanças
    // diferentes dão o mesmo cartão, só o dono decide.
    const arquivo = texto(i.file_path) || texto(i.notebook_path) || "(arquivo não informado)";
    const titulo = `${ferramenta === "Write" ? "gravar" : "editar"} ${arquivo}`;
    const detalhe = Array.isArray(i.edits)
      ? `${i.edits.length} trocas`
      : typeof i.new_string === "string"
        ? `troca de ${texto(i.old_string).length} por ${i.new_string.length} caracteres`
        : `${(texto(i.content) || texto(i.new_source)).length} caracteres`;
    const modo = i.replace_all === true || (Array.isArray(i.edits) && i.edits.some((e) => e?.replace_all === true))
      ? ", todas as ocorrências"
      : ferramenta === "NotebookEdit"
        ? `, ${{ delete: "exclui", insert: "insere" }[texto(i.edit_mode)] ?? "troca"} a célula ${umaLinha(texto(i.cell_id)) || "do início"}`
        : "";
    return { ...cartao(titulo, `${titulo} (${detalhe}${modo})`, "", !arquivo.startsWith("/")), completo: false };
  }
  // Das outras ferramentas (as de MCP, por exemplo) não se sabe qual campo guarda um segredo: vão os nomes dos campos e, à
  // vista, só o plano (da ferramenta nativa) e o site da URL, porque o caminho dela também pode ser um segredo (webhook).
  const linhas = Object.entries(i).map(([campo, v]) => {
    if (ferramenta === "ExitPlanMode" && campo === "plan" && typeof v === "string") return v;
    const url = campo === "url" ? siteDa(texto(v)) : "";
    return `${curto(umaLinha(campo), 80)}: ${url || "(valor não mostrado)"}`;
  });
  return { ...cartao(ferramenta, [ferramenta, ...linhas].join("\n"), "", false), completo: false };
}

function siteDa(v: string): string {
  try {
    const u = new URL(v);
    return /^https?:$/.test(u.protocol) ? u.origin : "";
  } catch { return ""; }
}
