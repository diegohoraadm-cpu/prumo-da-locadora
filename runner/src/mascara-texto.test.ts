import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { OCULTO } from "./mascara.js";
import { REGRAS, mascararTexto } from "./mascara-texto.js";

const web = createRequire(import.meta.url)("../../web/lib/mascara.js") as { REGRAS: RegExp[]; mascarar(t: string): string };

test("as regras são as mesmas do Web, na mesma ordem", () => {
  assert.deepEqual(REGRAS.map(String), web.REGRAS.map(String));
});

const F = "Ficticio0".repeat(12);
const EXEMPLOS: Array<[string, string]> = [
  ["cookie", `curl -H "Cookie: sessao=${F}; outro=1" https://example.com`],
  ["cookie sem aspas", `Cookie: sessao=${F}; outro=1`],
  ["senha", `mysql --password=${F}`],
  ["token entre aspas", `TOKEN="${F}" ./rodar`],
  ["chave do Prumo da Locadora", `curl -H "x-dgc: dgc_${F}"`],
  ["jwt", `echo eyJ${F}.${F}.${F}`],
  ["bearer", `curl -H "X: Bearer ${F}"`],
  ["url", `git clone https://ana:${F}@example.com/x`],
];
for (const [nome, texto] of EXEMPLOS) {
  test(`${nome}: some no runner, igual ao Web, e mascarar de novo não muda nada`, () => {
    const r = mascararTexto(texto, []);
    assert.equal(r.includes("Ficticio0"), false, r);
    assert.ok(r.includes(OCULTO));
    assert.equal(r, web.mascarar(texto));
    assert.equal(web.mascarar(r), r);
  });
}

test("senha em JSON dentro de JSON some, em qualquer nível, e o campo seguinte também", () => {
  let texto = JSON.stringify({ password: F, user: "ana", token: `x"${F}`, authorization: `Basic ${F}`, senha: `a,"b":"${F}"` });
  for (let nivel = 0; nivel < 4; nivel++) {
    const r = mascararTexto(texto, []);
    assert.equal(r.includes("Ficticio0"), false, `nível ${nivel}: ${r}`);
    assert.equal(web.mascarar(texto), r);
    assert.equal(web.mascarar(r).includes("Ficticio0"), false);
    texto = JSON.stringify({ corpo: texto });
  }
  assert.equal(mascararTexto(`{"password":"abc\\"${F}"}`, []).includes("Ficticio0"), false);
  assert.equal(mascararTexto(`{\\"password\\":\\"${F}`, []).includes("Ficticio0"), false, "sem a aspa que fecha");
  assert.ok(mascararTexto(`{\\"token\\":\\"${F}\\",\\"nome\\":\\"ana\\"}`, []).endsWith(`,\\"nome\\":\\"ana\\"}`));
});

test("nome dentro do valor do anterior e cabeçalho com o valor na linha de baixo", () => {
  for (const texto of [`token=valorTeste,senha: ${F}`, `token=a:senha: ${F}`, `token=senha:"${F}"`, `{"Cookie":\n "sid=${F}"}`, `{"Authorization":\n  "Basic ${F}"}`]) {
    const r = mascararTexto(texto, []);
    assert.equal(r.includes("Ficticio0"), false, r);
    assert.equal(web.mascarar(texto), r);
  }
});

test("valor em várias linhas e nome enorme não escapam", () => {
  for (const texto of [
    `export PASSWORD="abc\\\n${F}"`, `export PASSWORD="abc\n${F}\n${F}"; ls`, `senha='abc\n${F}`, `token${"a".repeat(201)}=${F}`, `x${"a".repeat(300)}_token=${F}`,
  ]) {
    const r = mascararTexto(texto, []);
    assert.equal(r.includes("Ficticio0"), false, r);
    assert.equal(web.mascarar(texto), r);
  }
  assert.ok(mascararTexto(`export PASSWORD="abc\n${F}"; ls`, []).endsWith("; ls"));
});

test("aspa que fecha a palavra não esconde o resto do comando; na dúvida, esconde", () => {
  for (const texto of ['grep -n "token=" a.txt\nrm -rf /srv/x', "grep 'password=' a.txt; rm -rf /srv/x", 'x=$(grep "^GROQ_TOKEN=" a); echo "$x"']) {
    assert.equal(mascararTexto(texto, []), texto);
    assert.equal(web.mascarar(texto), texto);
  }
  for (const texto of [`curl -d "token="${F}`, `echo don't; PASSWORD='${F} ${F}'`, `x "a token="${F} b"`, `"token": " ${F}"`, `token=" ${F}"`, `echo " token=" ${F}"`,
    `echo "usuario "password=" ${F}"`, `ssh h "mysql "password=" ${F}"`, `echo "a\nb "password=" ${F}"`,
    `# don't\ngrep "token=" f; mysql --password="${F} ${F}"`, `Não use a senha d'água. Rode: grep "token=" .env && PGPASSWORD="${F} ${F}" psql`,
    `echo ok # it's\ngrep 'token=' f\nexport SENHA='${F} ${F}'`]) {
    const r = mascararTexto(texto, []);
    assert.equal(r.includes("Ficticio0"), false, r);
    assert.equal(web.mascarar(texto), r);
  }
  assert.ok(web.mascarar(`password="${"linha\n".repeat(3_000_000)}`).length < 100, "texto gigante não estoura a pilha");
  for (const [abre, corpo] of [['password=', 'x\\\n'], ['Cookie: ', 'x\\\n']]) web.mascarar(abre + corpo.repeat(6_000_000));
  for (const [abre, corpo] of [['password="', '\\"x'], ["password='", '\\"x'], ['password=\\"', '\\\\\\"x']]) {
    assert.ok(web.mascarar(abre + corpo.repeat(3_000_000)).length < 100, abre);
  }
});

test("barra no fim da linha não deixa o resto do valor à vista", () => {
  for (const fim of ["\n", "\r\n"]) {
    for (const texto of [
      `{\\"password\\":\\"abc\\${fim}${F}\\"}`, `PASSWORD=abc\\${fim}${F}`, `PASSWORD=\\${fim}${F} ./x`,
      `curl -H "Authorization: \\${fim}Bearer ${F}"`, `Authorization: \\${fim}  ${F}`, `Authorization: Basic \\${fim}${F}`, `Authorization: Basic abc\\${fim}${F}`,
      `PASSWORD: \\${fim}password=\\"${F}`, `Authorization: abc\\${fim}Authorization: | \\"${F}`, `Cookie: a;\\${fim}token=Cookie: ${fim}${F}`,
      `Cookie: \\${fim}${fim}Cookie: ${fim}${F}`, `PASSWORD: \\"\\${fim}SENHA='\\${fim}abc${fim}${F}`,
      `Cookie: \\${fim}${" ".repeat(60)}sid=${F}`, `Authorization: \\${fim}${" ".repeat(60)}${F}`,
      `Cookie: \\${fim}sid=${F}`, `Cookie: sid=abc\\${fim}${F}`,
    ]) {
      const r = mascararTexto(texto, []);
      assert.equal(r.includes("Ficticio0"), false, r);
      assert.equal(web.mascarar(texto), r);
    }
  }
  for (const resto of ["  --quiet x", "  https://example.com"]) {
    for (const texto of [`rodar --password=${F} \\\n${resto}`, `curl -H "Authorization: Bearer ${F}" \\\n${resto}`, `curl -H 'Cookie: a=${F}' \\\n${resto}`]) {
      assert.ok(mascararTexto(texto, []).endsWith(`\n${resto}`), texto);
    }
  }
});

test("jwt com cabeçalho longo (certificado dentro) some", () => {
  const parte = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const jwt = `${parte({ alg: "RS256", x5c: ["A".repeat(9_000)] })}.${parte({ sub: "teste" })}.Ficticio0`;
  assert.equal(mascararTexto(`programa --assertion ${jwt}`, []), `programa --assertion ${OCULTO}`);
  assert.equal(web.mascarar(`programa --assertion ${jwt}`), `programa --assertion ${OCULTO}`);
});

test("texto grande e repetitivo não prende o runner", () => {
  for (const pedaco of ["token", "token=", 'token=\\\\"', "eyJ", "token ", "Cookie:", "Authorization", "senha='", "a://", "a", "a=", "\\"]) {
    const texto = pedaco.repeat(Math.ceil(200_000 / pedaco.length));
    const t0 = Date.now();
    mascararTexto(texto, []);
    web.mascarar(texto);
    assert.ok(Date.now() - t0 < 3_000, `${pedaco}: ${Date.now() - t0} ms`);
  }
});

test("cookie com aspas escapadas ou coladas não expõe o que vem depois", () => {
  for (const texto of [
    `curl -H "Cookie: a=\\"b\\"; sid=${F}" https://example.com`,
    `curl -H 'Cookie: a='"$X"'; sid=${F}' https://example.com`,
    `curl -H "Cookie: a=1" -H "Authorization: Basic ${F}" https://example.com`,
    `bash -c "curl -H \\"Cookie: a=1; sid=${F}\\" https://example.com"`,
    `{"Cookie":"sid=${F}"}`,
    `{ 'Set-Cookie' : 'sid=${F}; HttpOnly' }`,
    `{\\"Cookie\\":\\"sid=${F}\\"}`,
    `{\\\\\\"cookie\\\\\\": \\\\\\"sid=${F}\\\\\\"}`,
  ]) {
    assert.equal(mascararTexto(texto, []).includes("Ficticio0"), false, texto);
    assert.equal(web.mascarar(texto), mascararTexto(texto, []));
  }
});

test("Authorization: cada esquema, sozinho, some inteiro e o resto do comando continua à vista", () => {
  for (const nome of ["Authorization", "Proxy-Authorization"]) {
    for (const esquema of ["Basic ", "Bearer ", "bearer ", "Token ", "NTLM ", ""]) {
      for (const valor of [F, "Ficticio0"]) {
        for (const a of ['"', "'"]) {
          const texto = `curl -H ${a}${nome}: ${esquema}${valor}${a} https://example.com && ls`;
          const r = mascararTexto(texto, []);
          assert.equal(r, `curl -H ${a}${nome}: ${OCULTO}${a} https://example.com && ls`);
          assert.equal(web.mascarar(texto), r);
          assert.equal(web.mascarar(r), r);
        }
      }
    }
  }
  for (const texto of [
    `Authorization: Digest username="ana", response="${F}"`,
    `Authorization: Esquema-Novo ${F}`,
    `Authorization: Token token="${F}"`,
    `Proxy-Authorization: Token token="${F}", nonce="x"`,
    `curl -H 'Authorization: token="${F}"' https://example.com`,
    `Authorization: Basic ${F}, realm="${F}"`,
    `Authorization: Bearer ghp_${"a1".repeat(18)}.${F}`,
    `bash -c "curl -H \\"Authorization: Basic ${F}\\" https://example.com"`,
    `{"Authorization": "Basic ${F}"}`,
    `authorization=Basic ${F}`,
    `headers={'Authorization': 'Basic ${F}'}`,
  ]) {
    const r = mascararTexto(texto, []);
    assert.equal(r.includes("Ficticio0"), false, r);
    assert.equal(web.mascarar(texto), r);
    assert.equal(web.mascarar(r).includes("Ficticio0"), false);
  }
});

test("chave conhecida colada em outro campo não deixa o valor dele à vista", () => {
  const chave = "ghp_" + "a1".repeat(18);
  for (const texto of [
    `{"saida":"GITHUB_TOKEN=${chave}\\nSENHA: ${F}\\n"}`,
    `{token: ${chave},senha: ${F}}`,
    `token=${chave},senha: "${F} ${F}"`,
    `{"saida":"ok\\nAuthorization: Basic ${F}"}`,
    `{"saida":"ok\\nCookie: a=1; sid=${F}"}`,
    `HTTP_AUTHORIZATION=Basic ${F}`,
  ]) {
    const r = mascararTexto(texto, []);
    assert.equal(r.includes("Ficticio0") || r.includes(chave), false, r);
    assert.equal(web.mascarar(texto), r);
  }
});

test("usuário conhecido numa URL não impede de esconder a senha dela", () => {
  const usuario = "integracao-loja";
  const r = mascararTexto(`git clone https://${usuario}:${F}@example.com/x && ls`, [usuario]);
  assert.equal(r, `git clone ${OCULTO} && ls`);
});

test("valor conhecido que contém um padrão sai inteiro", () => {
  const segredo = `prefixo-dgc_${F}#sufixo`;
  assert.equal(mascararTexto(`echo ${segredo} fim`, [segredo]), `echo ${OCULTO} fim`);
});
