import assert from "node:assert/strict";
import test from "node:test";
import { isMasterPassword } from "../src/praxis/masterPassword.js";

test("senha errada ou vazia não abre a nota do mestre", async () => {
  for (const typed of ["", " ", "senha", "mestre"]) assert.equal(await isMasterPassword(typed), false);
});

// A senha não fica no repositório, que é público.
const password = process.env.QA_MASTER_PASSWORD;
test("a senha certa abre a nota do mestre", { skip: !password && "defina QA_MASTER_PASSWORD" }, async () => {
  assert.equal(await isMasterPassword(password), true);
});
