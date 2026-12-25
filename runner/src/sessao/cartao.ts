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
const SEM_PASTA = "(a pasta de trabalho não foi informada: este pedido pode mexer em outro lugar)\n";
const FORA_DO_SANDBOX = "(executar fora do sandbox)\n";

const texto = (v: unknown): string => (typeof v === "string" ? v : "");
const umaLinha = (v: string): string => v.replace(/\s+/g, " ").trim();

export function textoDoCartao(ferramenta: string, toolInput: unknown, cwd: unknown, segredos: string[]): TextoDoCartao {
  // Máscara antes do corte: cortar primeiro deixaria metade de um segredo à mostra.
  const oculta = (v: string): string => mascararTexto(v, segredos);
  const curto = (v: string, max: number): string => (v.length > max ? `${v.slice(0, max - 1)}…` : v);
  const pasta = oculta(texto(cwd));
  // Recebe o texto bruto e só aqui o esconde e corta. Qualquer trecho escondido ou cortado deixa o cartão incompleto: pode ter
  // levado um destino ou parte da operação. Os avisos vêm na frente para nunca cair no corte.
  // Sem a pasta, um comando ou um caminho relativo pode atingir outro lugar: avisa e fica incompleto.
  const temPasta = texto(cwd).startsWith("/");
  const cartao = (titulo: string, bruto: string, alcance = "", dependeDaPasta = true): TextoDoCartao => {
    const semPasta = dependeDaPasta && !temPasta;
    const escondeu = oculta(bruto) !== bruto || pasta !== texto(cwd);
    const comando = (semPasta ? SEM_PASTA : "") + alcance + (escondeu ? PARTE_OCULTA : "") + oculta(bruto);
    return {
      titulo: curto(umaLinha(oculta(titulo)), TITULO_MAX),
      comando: comando.length > COMANDO_MAX ? `${comando.slice(0, COMANDO_MAX)}… (cortado)` : comando,
      pasta: curto(pasta, PASTA_MAX),
      completo: !escondeu && !semPasta && comando.length <= COMANDO_MAX && pasta.length <= PASTA_MAX,
    };
  };
  const i = (typeof toolInput === "object" && !Array.isArray(toolInput) ? toolInput : {}) as Record<string, unknown>;
  if (ferramenta === "Bash" && texto(i.command).trim()) {
    const bruto = texto(i.command);
    // Aprovar fora do sandbox libera mais do que o mesmo comando confinado.
    return cartao(texto(i.description).trim() || bruto, bruto, i.dangerouslyDisableSandbox === true ? FORA_DO_SANDBOX : "");
  }
  if (["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(ferramenta)) {
    const arquivo = texto(i.file_path) || texto(i.notebook_path) || "(arquivo não informado)";
    const titulo = `${ferramenta === "Write" ? "gravar" : "editar"} ${arquivo}`;
    // O conteúdo vai no cartão (escondido e cortado como o de um comando): só com o tamanho, duas gravações diferentes dariam
    // o mesmo cartão. Faltou um campo que diz o que muda, o cartão fica incompleto.
    const ehTroca = ferramenta === "Edit" || ferramenta === "MultiEdit";
    const varias = ferramenta === "MultiEdit" && Array.isArray(i.edits);
    const trocas = (varias ? i.edits : [i]) as Array<Record<string, unknown> | null>;
    const novo = ferramenta === "NotebookEdit" ? i.new_source : i.content;
    const exclui = ferramenta === "NotebookEdit" && i.edit_mode === "delete";
    const detalhe = varias
      ? `${trocas.length} trocas`
      : ehTroca
        ? `troca de ${texto(i.old_string).length} por ${texto(i.new_string).length} caracteres`
        : `${texto(novo).length} caracteres`;
    const modo = i.replace_all === true || (varias && trocas.some((e) => e?.replace_all === true))
      ? ", todas as ocorrências"
      : ferramenta === "NotebookEdit"
        ? `, ${{ delete: "exclui", insert: "insere" }[texto(i.edit_mode)] ?? "troca"} a célula ${umaLinha(texto(i.cell_id)) || "do início"}`
        : "";
    const partes = ehTroca
      ? trocas.map((e, n) => `${trocas.length > 1 ? `troca ${n + 1}${e?.replace_all === true ? " (todas as ocorrências)" : ""}\n` : ""}SAI:\n${texto(e?.old_string)}\nENTRA:\n${texto(e?.new_string)}`)
      : exclui ? [] : [texto(novo)];
    const tipo = ferramenta === "NotebookEdit" && texto(i.cell_type) ? `, tipo ${umaLinha(texto(i.cell_type))}` : "";
    const inteiro = !!(texto(i.file_path) || texto(i.notebook_path)) && (ehTroca
      ? trocas.length > 0 && trocas.every((e) => typeof e?.old_string === "string" && typeof e?.new_string === "string")
      : exclui || typeof novo === "string");
    const c = cartao(titulo, [`${titulo} (${detalhe}${modo}${tipo})`, ...partes].join("\n\n"), "", !arquivo.startsWith("/"));
    return { ...c, completo: c.completo && inteiro };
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
