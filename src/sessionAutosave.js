import { isPlanesPreview } from "./previewAccess.js";

const DATABASE_NAME = "mega-dungeon";
const STORE_NAME = "autosaves";
const SESSION_KEY = isPlanesPreview() ? "planes-preview" : "current";
const OWNER_KEY = `${SESSION_KEY}:owner`;
const TAB_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

let databaseConnection;

function openDatabase() {
  databaseConnection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => {
        database.close();
        databaseConnection = undefined;
      };
      resolve(database);
    };
  }).catch((error) => {
    databaseConnection = undefined;
    throw error;
  });
  return databaseConnection;
}

export async function loadAutosave() {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(SESSION_KEY);
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

export class AutosaveConflictError extends Error {
  constructor() {
    super("Outra aba assumiu o salvamento da expedição.");
    this.name = "AutosaveConflictError";
  }
}

// A última aba que começou ou continuou uma expedição é a dona do salvamento; as outras não gravam por cima dela.
// Encerrar apaga a sessão e mantém o dono: sem ele, uma aba antiga recriaria a expedição encerrada.
// Dono e sessão são conferidos na mesma transação, então duas abas nunca se intercalam.
async function writeAsOwner(claim, write) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    let conflict = false;
    transaction.oncomplete = () => conflict ? reject(new AutosaveConflictError()) : resolve();
    transaction.onabort = () => reject(transaction.error);
    const request = store.get(OWNER_KEY);
    request.onsuccess = () => {
      conflict = !claim && request.result !== undefined && request.result !== TAB_ID;
      if (!conflict) write(store);
    };
  });
}

export function saveAutosave(session, { claim = false } = {}) {
  return writeAsOwner(claim, (store) => {
    store.put(TAB_ID, OWNER_KEY);
    store.put(session, SESSION_KEY);
  });
}

export function clearAutosave() {
  return writeAsOwner(false, (store) => {
    store.put(TAB_ID, OWNER_KEY);
    store.delete(SESSION_KEY);
  });
}
