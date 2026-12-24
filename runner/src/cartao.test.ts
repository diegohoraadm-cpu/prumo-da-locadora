import test from "node:test";
import assert from "node:assert/strict";
import { OCULTO } from "./mascara.js";
import { textoDoCartao } from "./sessao/cartao.js";

const F = "Ficticio0".repeat(4);
const bash = (command: string, segredos: string[] = []) => textoDoCartao("Bash", { command }, "/srv", segredos);
const AVISO = /^\(parte do que vai ser executado está oculta aqui/;

test("segredo escondido que é só um valor não tira a decisão do colaborador", () => {
  for (const comando of [
    "ls -la && echo oi",
    `TOKEN=${F} ./rodar`,
    `TOKEN="${F}" ./rodar`,
    `curl -H "Authorization: Basic ${F}==" https://example.com`,
    `curl -H "X: Bearer ${F}" https://example.com`,
  ]) {
    const c = bash(comando);
    assert.equal(c.completo, true, c.comando);
    assert.equal(c.comando.includes("Ficticio0"), false);
  }
  assert.equal(bash(`echo ${F}`, [F]).completo, true);
});

test("a máscara que pode ter levado parte da operação avisa no começo, e só o dono decide", () => {
  for (const comando of [
    `curl -H "Cookie: sid=${F}" https://example.com; rm -rf /srv/x`,
    `curl https://ana:${F}@example.com/x`,
    'TOKEN=$(rm -rf /srv/x) ./rodar',
    'TOKEN="$(rm -rf /srv/x)" ./rodar',
    "TOKEN=`id` ./rodar",
    'senha="a b" ./rodar',
    `curl -H "Authorization: Digest a=1, b=${F}" https://example.com; id`,
  ]) {
    const c = bash(comando);
    assert.equal(c.completo, false, c.comando);
    assert.match(c.comando, AVISO);
    assert.ok(c.comando.includes(OCULTO));
    assert.equal(c.comando.includes("Ficticio0"), false);
  }
});

test("caminho ou pasta com trecho escondido: só o dono decide", () => {
  assert.equal(textoDoCartao("Write", { file_path: "/srv/a.txt", content: "x" }, "/srv", []).completo, true);
  assert.equal(textoDoCartao("Write", { file_path: `/srv/${F}/a.txt`, content: "x" }, "/srv", [F]).completo, false);
  assert.equal(textoDoCartao("Bash", { command: "ls" }, `/srv/${F}`, [F]).completo, false);
});
