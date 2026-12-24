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
  assert.equal(textoDoCartao("Bash", { command: "ls" }, `/srv/${F}`, [F]).completo, false);
});
