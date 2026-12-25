import test from "node:test";
import assert from "node:assert/strict";
import { OCULTO } from "./mascara.js";
import { textoDoCartao } from "./sessao/cartao.js";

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
  assert.equal(textoDoCartao("Write", { file_path: "/srv/a.txt", content: "x" }, "/srv", []).completo, true);
  assert.equal(textoDoCartao("Write", { file_path: `/srv/${F}/a.txt`, content: "x" }, "/srv", [F]).completo, false);
  assert.equal(bash("ls").completo, true);
  const naPasta = textoDoCartao("Bash", { command: "ls" }, `/srv/${F}`, [F]);
  assert.equal(naPasta.completo, false);
  assert.match(naPasta.comando, AVISO);
  assert.match(textoDoCartao("Edit", { file_path: `/srv/${F}/a.txt`, old_string: "a", new_string: "b" }, "/srv", [F]).comando, AVISO);
  const celula = (cell_id: string, segredos: string[] = []) => textoDoCartao("NotebookEdit", { notebook_path: "/srv/a.ipynb", cell_id, new_source: "x" }, "/srv", segredos);
  assert.equal(celula("c1").completo, true);
  assert.equal(celula(`c-${F}`, [F]).completo, false);
  const longa = "c".repeat(300);
  assert.ok(celula(longa).comando.includes(longa));
});

test("sem a pasta de trabalho, o que depende dela só o dono decide", () => {
  for (const cwd of [undefined, "", null, "relativa"]) {
    const c = textoDoCartao("Bash", { command: "rm -rf *" }, cwd, []);
    assert.equal(c.completo, false);
    assert.match(c.comando, /^\(a pasta de trabalho não foi informada/);
    assert.equal(textoDoCartao("Write", { file_path: "a.txt", content: "x" }, cwd, []).completo, false);
    assert.equal(textoDoCartao("Write", { file_path: "/srv/a.txt", content: "x" }, cwd, []).completo, true);
  }
});

test("edição de arquivo mostra o que muda; sem isso, só o dono decide", () => {
  const c = (f: string, i: Record<string, unknown>, segredos: string[] = []) => textoDoCartao(f, i, "/srv", segredos);
  const a = { file_path: "/srv/a" };
  const zero = c("Write", { ...a, content: "ativo=0" });
  const um = c("Write", { ...a, content: "ativo=1" });
  assert.notEqual(zero.comando, um.comando);
  assert.equal(um.completo, true);
  assert.ok(um.comando.includes("ativo=1"));
  const varias = c("MultiEdit", { ...a, edits: [{ old_string: "um", new_string: "dois" }, { old_string: "tres", new_string: "quatro", replace_all: true }] });
  assert.equal(varias.completo, true);
  for (const t of ["um", "dois", "tres", "quatro", "troca 2 (todas as ocorrências)"]) assert.ok(varias.comando.includes(t));
  const secreto = c("Write", { ...a, content: `TOKEN=${F}` });
  assert.equal(secreto.completo, false);
  assert.match(secreto.comando, AVISO);
  assert.equal(secreto.comando.includes("Ficticio0"), false);
  assert.equal(c("Edit", { ...a, old_string: "x", new_string: "y".repeat(9_000) }).completo, false);
  const cookie = `{"Cookie":"sid=${F}"}`;
  for (const e of [c("Write", { ...a, content: cookie }), c("Edit", { ...a, old_string: cookie, new_string: "{}" }), c("Edit", { ...a, old_string: "{}", new_string: cookie })]) {
    assert.equal(e.completo, false);
    assert.equal(e.comando.includes("Ficticio0"), false);
  }
  // Falta o que diz a mudança, ou veio num campo que a ferramenta não usa.
  assert.equal(c("Write", a).completo, false);
  assert.equal(c("Write", { ...a, new_string: "x" }).completo, false);
  assert.equal(c("Write", { content: "x" }).completo, false);
  assert.equal(c("Edit", { ...a, new_string: "x" }).completo, false);
  assert.equal(c("MultiEdit", { ...a, edits: [] }).completo, false);
  assert.equal(c("MultiEdit", { ...a, edits: [null] }).completo, false);
  assert.equal(c("NotebookEdit", { notebook_path: "/srv/a.ipynb", cell_id: "c", edit_mode: "delete" }).completo, true);
});
