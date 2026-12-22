import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

// Só o que sessionAutosave.js usa do IndexedDB: uma loja, get/put/delete e o fim da transação.
function createFakeIndexedDb(records) {
  const later = (callback) => setImmediate(callback);
  return {
    open() {
      const request = {};
      later(() => {
        request.result = {
          close() {},
          transaction() {
            const transaction = {};
            let pending = 0;
            const settle = () => later(() => { if (!pending) transaction.oncomplete?.(); });
            transaction.objectStore = () => ({
              get(key) {
                const read = {};
                pending += 1;
                later(() => {
                  read.result = records.get(key);
                  read.onsuccess?.();
                  pending -= 1;
                  settle();
                });
                return read;
              },
              put: (value, key) => { records.set(key, structuredClone(value)); },
              delete: (key) => { records.delete(key); }
            });
            return transaction;
          }
        };
        request.onsuccess();
      });
      return request;
    }
  };
}

let records;
let openTab;
let tabs = 0;

beforeEach(() => {
  records = new Map();
  globalThis.indexedDB = createFakeIndexedDb(records);
  // Cada importação com outro endereço é um módulo novo, como em outra aba.
  openTab = () => import(`../src/sessionAutosave.js?aba=${tabs += 1}`);
});

test("salva, lê e apaga a expedição", async () => {
  const tab = await openTab();
  assert.equal(await tab.loadAutosave(), undefined);
  await tab.saveAutosave({ floor: 3 }, { claim: true });
  await tab.saveAutosave({ floor: 4 });
  assert.deepEqual(await tab.loadAutosave(), { floor: 4 });
  await tab.clearAutosave();
  assert.equal(await tab.loadAutosave(), undefined);
});

test("uma aba não grava nem apaga a expedição assumida por outra", async () => {
  const first = await openTab();
  const second = await openTab();
  await first.saveAutosave({ from: "primeira" }, { claim: true });
  await second.saveAutosave({ from: "segunda" }, { claim: true });

  await assert.rejects(first.saveAutosave({ from: "primeira de novo" }), first.AutosaveConflictError);
  await assert.rejects(first.clearAutosave(), first.AutosaveConflictError);
  assert.deepEqual(await second.loadAutosave(), { from: "segunda" });

  await first.saveAutosave({ from: "retomada" }, { claim: true });
  assert.deepEqual(await second.loadAutosave(), { from: "retomada" });
});

test("depois que outra aba encerra a expedição, a aba antiga não a recria", async () => {
  const first = await openTab();
  const second = await openTab();
  await first.saveAutosave({ from: "primeira" }, { claim: true });
  await second.saveAutosave({ from: "segunda" }, { claim: true });
  await second.clearAutosave();

  await assert.rejects(first.saveAutosave({ from: "primeira de novo" }), first.AutosaveConflictError);
  assert.equal(await first.loadAutosave(), undefined);

  await first.saveAutosave({ from: "nova" }, { claim: true });
  assert.deepEqual(await second.loadAutosave(), { from: "nova" });
});

test("salvamento de versões anteriores, sem dono, é lido e pode ser continuado", async () => {
  records.set("current", { floor: 11 });
  const tab = await openTab();
  assert.deepEqual(await tab.loadAutosave(), { floor: 11 });
  await tab.saveAutosave({ floor: 12 });
  assert.deepEqual(await tab.loadAutosave(), { floor: 12 });
});
