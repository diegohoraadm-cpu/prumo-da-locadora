import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { OCULTO } from "./mascara.js";
import { textoDoCartao } from "./sessao/cartao.js";

const web = createRequire(import.meta.url)("../../web/lib/mascara.js") as { mascarar(t: string): string };
const F = "Ficticio0".repeat(4);
const bash = (command: string, segredos: string[] = []) => textoDoCartao("Bash", { command }, "/srv", segredos);
const AVISO = /^\(há um trecho escondido aqui/;

test("comando sem nada escondido: sem aviso, e o colaborador pode decidir", () => {
  const c = bash("ls -la && echo oi");
  assert.equal(c.completo, true);
  assert.equal(c.comando, "ls -la && echo oi");
});

test("qualquer trecho escondido avisa no começo, e só o dono decide", () => {
  for (const comando of [
    `TOKEN=${F} ./rodar`,
    `curl -H "Authorization: Basic ${F}==" https://example.com`,
    `curl -H "Cookie: sid=${F}" https://example.com; rm -rf /srv/x`,
    `curl https://ana:${F}@example.com/x`,
    `cp a.csv /srv/token=${F}/relatorio.csv`,
    "TOKEN=$(rm -rf /srv/x) ./rodar",
  ]) {
    const c = bash(comando);
    assert.equal(c.completo, false, c.comando);
    assert.match(c.comando, AVISO);
    assert.ok(c.comando.includes(OCULTO));
    assert.equal(c.comando.includes("Ficticio0"), false);
  }
  assert.equal(bash(`echo ${F}`, [F]).completo, false);
  assert.match(textoDoCartao("Bash", { command: `echo ${F}`, dangerouslyDisableSandbox: true }, "/srv", [F]).comando, /^\(executar fora do sandbox\)\n\(há um trecho/);
});

test("caminho ou pasta com trecho escondido: só o dono decide", () => {
  assert.equal(textoDoCartao("Write", { file_path: "/srv/a.txt", content: "x" }, "/srv", []).comando, "gravar /srv/a.txt (1 caracteres)");
  assert.equal(textoDoCartao("Write", { file_path: `/srv/${F}/a.txt`, content: "x" }, "/srv", [F]).completo, false);
  assert.equal(bash("ls").completo, true);
  const naPasta = textoDoCartao("Bash", { command: "ls" }, `/srv/${F}`, [F]);
  assert.equal(naPasta.completo, false);
  assert.match(naPasta.comando, AVISO);
  assert.match(textoDoCartao("Edit", { file_path: `/srv/${F}/a.txt`, old_string: "a", new_string: "b" }, "/srv", [F]).comando, AVISO);
  const celula = (cell_id: string, segredos: string[] = []) => textoDoCartao("NotebookEdit", { notebook_path: "/srv/a.ipynb", cell_id, new_source: "x" }, "/srv", segredos);
  assert.equal(celula(`c-${F}`, [F]).completo, false);
  const longa = "c".repeat(300);
  assert.ok(celula(longa).comando.includes(longa));
});

test("sem a pasta de trabalho, o que depende dela só o dono decide", () => {
  for (const cwd of [undefined, "", null, "relativa"]) {
    const c = textoDoCartao("Bash", { command: "rm -rf *" }, cwd, []);
    assert.equal(c.completo, false);
    assert.match(c.comando, /^\(a pasta de trabalho não foi informada/);
    assert.match(textoDoCartao("Write", { file_path: "a.txt", content: "x" }, cwd, []).comando, /^\(a pasta de trabalho/);
    assert.doesNotMatch(textoDoCartao("Write", { file_path: "/srv/a.txt", content: "x" }, cwd, []).comando, /pasta de trabalho/);
  }
});

test("mudança em arquivo: nunca mostra o texto, e só o dono decide", () => {
  for (const [f, i] of [
    ["Write", { file_path: "/srv/.env", content: "texto-novo" }],
    ["Edit", { file_path: "/srv/.env", old_string: "texto-velho", new_string: "texto-novo" }],
    ["MultiEdit", { file_path: "/srv/.env", edits: [{ old_string: "texto-velho", new_string: "texto-novo" }] }],
    ["NotebookEdit", { notebook_path: "/srv/a.ipynb", cell_id: "c1", new_source: "texto-novo" }],
  ] as const) {
    const c = textoDoCartao(f, i, "/srv", []);
    assert.equal(c.completo, false, f);
    assert.equal(/texto-/.test(JSON.stringify(c)), false, f);
  }
});

test("comando enorme: não mostra pedaço nenhum, avisa e só o dono decide", () => {
  const c = bash(`echo ${"a".repeat(70_000)}`);
  assert.equal(c.completo, false);
  assert.ok(c.comando.includes("grande demais"));
  assert.ok(c.comando.length < 1_000);
});

test("vazio grande vira marca com o tamanho, avisa, e o colaborador pode decidir", () => {
  for (const [comando, marca] of [
    [`ls${"\n".repeat(60)}rm -rf /srv/x`, "(59 linhas em branco)"],
    [`ls${" \n".repeat(60)}rm -rf /srv/x`, "linhas em branco)"],
    [`ls${" ".repeat(300)}; rm -rf /srv/x`, "(300 espaços)"],
  ]) {
    const c = bash(comando);
    assert.equal(c.completo, true, marca);
    assert.match(c.comando, /^\(há um espaço vazio grande/);
    assert.ok(c.comando.includes(marca) && c.comando.endsWith("rm -rf /srv/x"), c.comando);
  }
});

test("cartão completo não muda quando o Web passa a máscara de novo", () => {
  for (const vazio of [" ".repeat(45), "\n".repeat(9)]) {
    const c = bash(`ls${vazio}"token=" ; rm -rf /srv/x; echo "fim"`);
    assert.equal(c.completo && web.mascarar(c.comando) !== c.comando, false, c.comando);
    assert.ok(c.comando.includes("rm -rf /srv/x") || AVISO.test(c.comando), c.comando);
  }
});

test("fim de linha do Windows: avisa, e só o dono decide, porque o comando roda diferente", () => {
  const c = bash("echo a \\\r\nrm -rf dados\r\n");
  assert.equal(c.completo, false);
  assert.equal(c.comando, "(este comando tem fim de linha do Windows e pode rodar diferente do que aparece aqui)\necho a \\\nrm -rf dados\n");
  assert.ok(bash(`ls${"\u00a0".repeat(45)}x`).comando.includes("\\u00a0"));
  assert.equal(bash(`ls${"\u00a0".repeat(45)}x`).completo, false);
  assert.equal(bash(`ls\n${`${"\u00a0".repeat(9)}\n`.repeat(5)}rm x`).completo, false);
  assert.equal(bash("ls\r\nrm\rx").completo, false);
});

test("caractere invisível vira marca, e só o dono decide", () => {
  for (const [comando, marca] of [
    ["echo \u202e; rm -rf /srv/x", "\\u202e"],
    ["ls\u200b", "\\u200b"],
    ["ls\rrm", "\\u000d"],
    [`ls${"\u2800".repeat(400)};rm x`, "\\u2800"],
    ["ls\u3164;rm x", "\\u3164"],
    ["ls\u200d;rm x", "\\u200d"],
    ["ls\u{e0041};rm x", "\\ue0041"],
    ["ls\u{e0101};rm x", "\\ue0101"],
  ]) {
    const c = bash(comando);
    assert.equal(c.completo, false, marca);
    assert.match(c.comando, /^\(há caracteres invisíveis/);
    assert.ok(c.comando.includes(marca), c.comando);
  }
  const comum = "cat <<FIM\n\tação\n   \n\n        recuo\n\nFIM\necho 👩‍🚀";
  assert.deepEqual([bash(comum).comando, bash(comum).completo], [comum, true]);
});
