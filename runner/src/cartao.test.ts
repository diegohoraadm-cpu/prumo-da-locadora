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
