// Take Initiative's records in the VTT (L1b of the VTT's docs/PIANO_FASE_5.md, F5-D11 (a)): the part of IndexedDB its
// stores use (src/actorArchiveStore.js, src/combatLog.js, src/historyLocalStore.js, src/fiveToolsArchiveStore.js,
// src/monsterStatblockTextStore.js, src/privatePackStore.js, src/campaignTransfer.js, src/campaignImport.js), kept in the
// host's memory (contract 1.22, `memory`) instead of the browser. Each database is one archive of the memory: its schema
// under the key "schema", each record under the JSON of [store, key]; one transaction is one write, all or none.
// Transactions run one at a time per database, across the pages of the window (the archive's `exclusive`); a
// transaction that writes completes once the server has kept it.
//
// What is there: open with a version and onupgradeneeded (createObjectStore, createIndex, abort), transactions readonly
// and readwrite with oncomplete/onerror/onabort and abort(), get, getAll, getAllKeys, getKey, put, add (ConstraintError,
// preventDefault), delete, clear, count, openCursor next/prev (continue, delete, update), indexes on a path or a list
// of paths; keys are numbers, strings and arrays of them; ranges are IndexedDB's own IDBKeyRange (or { lower, upper,
// lowerOpen, upperOpen }). Values are JSON, as the server keeps them. Not there: autoIncrement, multiEntry, unique
// cursors, databases(), deleteDatabase().

const SCHEMA_KEY = "schema";

function domError(name, message) {
  if (typeof globalThis.DOMException === "function") return new globalThis.DOMException(message, name);
  const error = new Error(message);
  error.name = name;
  return error;
}

// A task of its own, without the clamp of nested timers: the next request of a transaction waits for the promises the
// previous one resolved, as in IndexedDB.
const nextTask = (() => {
  if (typeof globalThis.setImmediate === "function") return (fn) => globalThis.setImmediate(fn);
  if (typeof globalThis.MessageChannel === "function") {
    const channel = new globalThis.MessageChannel();
    const queue = [];
    channel.port1.onmessage = () => { const fn = queue.shift(); if (fn) fn(); };
    return (fn) => { queue.push(fn); channel.port2.postMessage(null); };
  }
  return (fn) => setTimeout(fn, 0);
})();
const task = () => new Promise((resolve) => nextTask(resolve));

// --- Keys and ranges ---------------------------------------------------------------------------------------------

function validKey(key) {
  if (typeof key === "number") return Number.isFinite(key);
  if (typeof key === "string") return true;
  if (Array.isArray(key)) return key.every(validKey);
  return false;
}

function checkKey(key) {
  if (!validKey(key)) throw domError("DataError", "Chiave non valida per il database di Take Initiative.");
  return key;
}

const rank = (key) => (typeof key === "number" ? 1 : typeof key === "string" ? 3 : 5);

export function compareKeys(a, b) {
  const difference = rank(a) - rank(b);
  if (difference) return Math.sign(difference);
  if (Array.isArray(a)) {
    for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
      const step = compareKeys(a[i], b[i]);
      if (step) return step;
    }
    return Math.sign(a.length - b.length);
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

const isRange = (query) => !!query && typeof query === "object" && !Array.isArray(query) && ("lower" in query || "upper" in query);

// null: every key. Otherwise { lower, upper, lowerOpen, upperOpen }, a single key as a range of one.
function toRange(query) {
  if (query === undefined || query === null) return null;
  if (isRange(query)) {
    return {
      lower: query.lower === undefined ? undefined : checkKey(query.lower),
      upper: query.upper === undefined ? undefined : checkKey(query.upper),
      lowerOpen: !!query.lowerOpen,
      upperOpen: !!query.upperOpen,
    };
  }
  checkKey(query);
  return { lower: query, upper: query, lowerOpen: false, upperOpen: false };
}

function inRange(key, range) {
  if (!range) return true;
  if (range.lower !== undefined) {
    const below = compareKeys(key, range.lower);
    if (below < 0 || (below === 0 && range.lowerOpen)) return false;
  }
  if (range.upper !== undefined) {
    const above = compareKeys(key, range.upper);
    if (above > 0 || (above === 0 && range.upperOpen)) return false;
  }
  return true;
}

function valueAtPath(value, path) {
  if (path === "") return value;
  let current = value;
  for (const part of String(path).split(".")) {
    if (!current || typeof current !== "object" || !(part in current)) return undefined;
    current = current[part];
  }
  return current;
}

// The key a key path gives for a value, or undefined when the value has none (or not a valid one).
function keyAtPath(value, keyPath) {
  if (Array.isArray(keyPath)) {
    const parts = keyPath.map((path) => valueAtPath(value, path));
    return parts.every(validKey) ? parts : undefined;
  }
  const key = valueAtPath(value, keyPath);
  return validKey(key) ? key : undefined;
}

// A value as the server keeps it: JSON, copied.
function jsonCopy(value) {
  let text;
  try { text = JSON.stringify(value); } catch { text = undefined; }
  if (text === undefined) throw domError("DataCloneError", "Un record di Take Initiative non è JSON.");
  return JSON.parse(text);
}

const recordKey = (store, key) => JSON.stringify([store, key]);
const storePrefix = (store) => `${JSON.stringify([store]).slice(0, -1)},`;

function nameList(names) {
  const list = [...names].sort();
  return Object.freeze(Object.assign(list, {
    contains: (name) => list.includes(name),
    item: (index) => list[index] ?? null,
  }));
}

function emptySchema() {
  return { version: 0, stores: {} };
}

function copySchema(schema) {
  return JSON.parse(JSON.stringify(schema));
}

// The public methods of an object, bound to it: pages and tests may call them detached, as the closures of other
// implementations allow.
function bindMethods(target) {
  for (const name of Object.getOwnPropertyNames(Object.getPrototypeOf(target))) {
    if (name === "constructor" || name.startsWith("_")) continue;
    const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target), name);
    if (typeof descriptor?.value === "function") target[name] = descriptor.value.bind(target);
  }
}

// --- Requests ----------------------------------------------------------------------------------------------------

function makeRequest(source, transaction) {
  return {
    result: undefined,
    error: null,
    readyState: "pending",
    source,
    transaction,
    onsuccess: null,
    onerror: null,
  };
}

function makeEvent(type, target, extra = {}) {
  const event = {
    type,
    target,
    currentTarget: target,
    defaultPrevented: false,
    preventDefault() { event.defaultPrevented = true; },
    stopPropagation() {},
    ...extra,
  };
  return event;
}

function report(error) {
  try { globalThis.console?.error?.(error); } catch { /* nothing to report to */ }
}

// --- Transactions ------------------------------------------------------------------------------------------------

class RecordTransaction {
  constructor(db, storeNames, mode, options = {}) {
    this.db = db;
    this.mode = mode;
    this.objectStoreNames = nameList(storeNames);
    this.durability = options?.durability || "default";
    this._versioned = options?.versioned === true;
    this.error = null;
    this.oncomplete = null;
    this.onerror = null;
    this.onabort = null;
    this._queue = [];
    this._changes = new Map();
    this._state = "active";
    this._wake = null;
    bindMethods(this);
  }

  objectStore(name) {
    if (this._state !== "active") throw domError("InvalidStateError", "La transazione è già finita.");
    if (!this.objectStoreNames.contains(name)) throw domError("NotFoundError", `Archivio «${name}» non nella transazione.`);
    return new RecordStore(this, name);
  }

  abort() {
    if (this._state !== "active") throw domError("InvalidStateError", "La transazione è già finita.");
    this._abort(null);
  }

  commit() {}

  // A request: op runs when the transaction reaches it and gives the result, or throws for the request's error.
  _request(source, op, request = makeRequest(source, this)) {
    if (this._state !== "active") throw domError("TransactionInactiveError", "La transazione è già finita.");
    request.readyState = "pending";
    this._queue.push({ request, op });
    this._wake?.();
    return request;
  }

  _readOnlyCheck() {
    if (this.mode === "readonly") throw domError("ReadOnlyError", "Transazione in sola lettura.");
  }

  // The record of a store as this transaction sees it: its own changes over the archive.
  _get(store, key) {
    const id = recordKey(store, key);
    if (this._changes.has(id)) {
      const change = this._changes.get(id);
      return change.deleted ? undefined : jsonCopy(change.value);
    }
    if (this._snapshot) return this._snapshot.has(id) ? jsonCopy(this._snapshot.get(id)) : undefined;
    return this.db._archive.get(id);
  }

  _has(store, key) {
    const id = recordKey(store, key);
    if (this._changes.has(id)) return !this._changes.get(id).deleted;
    return (this._snapshot || this.db._archive).has(id);
  }

  // Every key of a store, in IndexedDB's order.
  _keys(store) {
    const prefix = storePrefix(store);
    const keys = new Map();
    for (const id of (this._snapshot || this.db._archive).keys()) {
      if (!id.startsWith(prefix)) continue;
      keys.set(id, JSON.parse(id)[1]);
    }
    for (const [id, change] of this._changes) {
      if (!id.startsWith(prefix)) continue;
      if (change.deleted) keys.delete(id);
      else keys.set(id, change.key);
    }
    return [...keys.values()].sort(compareKeys);
  }

  _set(store, key, value) {
    this._changes.set(recordKey(store, key), { store, key, value: jsonCopy(value) });
  }

  _delete(store, key) {
    this._changes.set(recordKey(store, key), { store, key, deleted: true });
  }

  _abort(error) {
    if (this._state !== "active") return;
    this._state = "aborted";
    this.error = error;
    this._changes.clear();
    const pending = this._queue.splice(0);
    this._wake?.();
    this._finished = (async () => {
      await task();
      for (const { request } of pending) {
        request.readyState = "done";
        request.result = undefined;
        request.error = domError("AbortError", "Transazione annullata.");
        try { request.onerror?.(makeEvent("error", request)); } catch (thrown) { report(thrown); }
      }
      this.db._afterAbort?.(this);
      try { this.onabort?.(makeEvent("abort", this)); } catch (thrown) { report(thrown); }
    })();
  }

  _fail(request, error) {
    request.readyState = "done";
    request.result = undefined;
    request.error = error;
    const event = makeEvent("error", request);
    try { request.onerror?.(event); } catch (thrown) { report(thrown); this._abort(domError("AbortError", "Errore in un gestore.")); return; }
    if (event.defaultPrevented || this._state !== "active") return;
    try { this.onerror?.(makeEvent("error", request)); } catch (thrown) { report(thrown); }
    this._abort(error);
  }

  // Runs the requests one per task until none is left, then writes the changes in one go.
  async _run() {
    if (this._versioned) {
      try {
        const {rev,entries} = await this.db._archive.readVersioned();
        this._snapshot = new Map(entries);
        this._revision = rev;
      } catch (error) {
        this._abort(error);
        return this._finished;
      }
    }
    for (;;) {
      if (this._state !== "active") return this._finished;
      const next = this._queue.shift();
      if (!next) {
        // Nothing waiting: a task more, for the promises of the last results to ask for more.
        await task();
        if (this._state !== "active") return this._finished;
        if (this._queue.length) continue;
        return this._commit();
      }
      const { request, op } = next;
      let result;
      try {
        result = op();
      } catch (error) {
        this._fail(request, error);
        await task();
        continue;
      }
      request.readyState = "done";
      request.error = null;
      request.result = result;
      try {
        request.onsuccess?.(makeEvent("success", request));
      } catch (thrown) {
        report(thrown);
        this._abort(domError("AbortError", "Errore in un gestore."));
      }
      await task();
    }
  }

  async _commit() {
    this._state = "committing";
    const changes = [];
    for (const [id, change] of this._changes) changes.push(change.deleted ? { key: id, delete: true } : { key: id, value: change.value });
    if (this.mode === "versionchange") changes.push({ key: SCHEMA_KEY, value: this.db._schema });
    try {
      if (changes.length && this._versioned) {
        const result = await this.db._archive.compareWrite(this._revision,changes);
        if (result.status !== "ok") throw domError("VersionError","Archivio aggiornato da un'altra finestra.");
      } else if (changes.length) await this.db._archive.write(changes);
    } catch (error) {
      this._state = "active";
      this._abort(error instanceof Error ? error : domError("UnknownError", String(error)));
      return this._finished;
    }
    this._state = "done";
    try { this.oncomplete?.(makeEvent("complete", this)); } catch (thrown) { report(thrown); }
    return undefined;
  }
}

// The records of a store, or of an index, in a range and a direction: [{ key, primaryKey, value }].
function rows(tx, store, index, range, direction) {
  const list = [];
  for (const primaryKey of tx._keys(store)) {
    if (!index) {
      if (inRange(primaryKey, range)) list.push({ key: primaryKey, primaryKey });
      continue;
    }
    const value = tx._get(store, primaryKey);
    const key = keyAtPath(value, index.keyPath);
    if (key !== undefined && inRange(key, range)) list.push({ key, primaryKey, value });
  }
  if (index) list.sort((a, b) => compareKeys(a.key, b.key) || compareKeys(a.primaryKey, b.primaryKey));
  if (direction === "prev") list.reverse();
  return list;
}

function checkDirection(direction) {
  const chosen = direction ?? "next";
  if (chosen !== "next" && chosen !== "prev") throw domError("NotSupportedError", `Direzione «${chosen}» non disponibile.`);
  return chosen;
}

class RecordCursor {
  constructor(source, tx, store, list, request, withValue) {
    this.source = source;
    this.direction = "next";
    this.request = request;
    this._tx = tx;
    this._store = store;
    this._list = list;
    this._at = -1;
    this._withValue = withValue;
    this.key = undefined;
    this.primaryKey = undefined;
    this.value = undefined;
    bindMethods(this);
  }

  // The next row whose record is still there; the cursor, or null at the end.
  _advance(steps = 1) {
    let left = steps;
    while (left > 0) {
      this._at += 1;
      if (this._at >= this._list.length) {
        this.key = undefined;
        this.primaryKey = undefined;
        this.value = undefined;
        return null;
      }
      if (this._tx._has(this._store, this._list[this._at].primaryKey)) left -= 1;
    }
    const row = this._list[this._at];
    this.key = row.key;
    this.primaryKey = row.primaryKey;
    if (this._withValue) this.value = this._tx._get(this._store, row.primaryKey);
    return this;
  }

  continue(key) {
    if (key !== undefined) throw domError("NotSupportedError", "continue(chiave) non disponibile.");
    this._tx._request(this.source, () => this._advance(1), this.request);
  }

  advance(count) {
    this._tx._request(this.source, () => this._advance(Math.max(1, Number(count) || 1)), this.request);
  }

  delete() {
    this._tx._readOnlyCheck();
    const primaryKey = this.primaryKey;
    return this._tx._request(this.source, () => { this._tx._delete(this._store, primaryKey); return undefined; });
  }

  update(value) {
    this._tx._readOnlyCheck();
    const primaryKey = this.primaryKey;
    const schema = this._tx.db._schema.stores[this._store];
    const inValue = schema.keyPath === null ? primaryKey : keyAtPath(value, schema.keyPath);
    if (inValue === undefined || compareKeys(inValue, primaryKey) !== 0) {
      throw domError("DataError", "update() non può cambiare la chiave.");
    }
    return this._tx._request(this.source, () => {
      checkUnique(this._tx, this._store, value, primaryKey);
      this._tx._set(this._store, primaryKey, value);
      return primaryKey;
    });
  }
}

function checkUnique(tx, store, value, primaryKey) {
  const indexes = tx.db._schema.stores[store].indexes;
  for (const index of Object.values(indexes)) {
    if (!index.unique) continue;
    const key = keyAtPath(value, index.keyPath);
    if (key === undefined) continue;
    for (const row of rows(tx, store, index, toRange(key), "next")) {
      if (compareKeys(row.primaryKey, primaryKey) !== 0) throw domError("ConstraintError", "Indice unico già occupato.");
    }
  }
}

// What a store and its indexes share: reading in a range.
function readers(tx, store, index, source) {
  const list = (query, direction = "next") => {
    const range = toRange(query);
    // One key of the store: straight to its record, without going through the others.
    if (!index && range && range.lower !== undefined && !range.lowerOpen && !range.upperOpen
      && range.upper !== undefined && compareKeys(range.lower, range.upper) === 0) {
      return tx._has(store, range.lower) ? [{ key: range.lower, primaryKey: range.lower }] : [];
    }
    return rows(tx, store, index, range, direction);
  };
  const valueOf = (row) => (index ? jsonCopy(row.value) : tx._get(store, row.primaryKey));
  const limit = (count) => (count === undefined || count === 0 ? Infinity : Math.max(0, Number(count) || 0));
  return {
    get(query) {
      toRange(query);
      return tx._request(source, () => { const row = list(query)[0]; return row ? valueOf(row) : undefined; });
    },
    getKey(query) {
      toRange(query);
      return tx._request(source, () => list(query)[0]?.primaryKey);
    },
    getAll(query, count) {
      toRange(query);
      return tx._request(source, () => list(query).slice(0, limit(count)).map(valueOf));
    },
    getAllKeys(query, count) {
      toRange(query);
      return tx._request(source, () => list(query).slice(0, limit(count)).map((row) => row.primaryKey));
    },
    count(query) {
      toRange(query);
      return tx._request(source, () => list(query).length);
    },
    openCursor(query, direction) {
      toRange(query);
      const chosen = checkDirection(direction);
      const request = makeRequest(source, tx);
      return tx._request(source, () => {
        const cursor = new RecordCursor(source, tx, store, list(query, chosen), request, true);
        cursor.direction = chosen;
        return cursor._advance(1);
      }, request);
    },
    openKeyCursor(query, direction) {
      toRange(query);
      const chosen = checkDirection(direction);
      const request = makeRequest(source, tx);
      return tx._request(source, () => {
        const cursor = new RecordCursor(source, tx, store, list(query, chosen), request, false);
        cursor.direction = chosen;
        return cursor._advance(1);
      }, request);
    },
  };
}

class RecordIndex {
  constructor(store, name) {
    const schema = store.transaction.db._schema.stores[store.name].indexes[name];
    this.objectStore = store;
    this.name = name;
    this.keyPath = schema.keyPath;
    this.unique = !!schema.unique;
    this.multiEntry = false;
    Object.assign(this, readers(store.transaction, store.name, schema, this));
  }
}

class RecordStore {
  constructor(tx, name) {
    const schema = tx.db._schema.stores[name];
    this.transaction = tx;
    this.name = name;
    this.keyPath = schema.keyPath;
    this.autoIncrement = false;
    this.indexNames = nameList(Object.keys(schema.indexes));
    Object.assign(this, readers(tx, name, null, this));
    bindMethods(this);
  }

  _keyOf(value, key) {
    const schema = this.transaction.db._schema.stores[this.name];
    if (schema.keyPath !== null) {
      if (key !== undefined) throw domError("DataError", "Chiave esplicita in un archivio con keyPath.");
      const found = keyAtPath(value, schema.keyPath);
      if (found === undefined) throw domError("DataError", "Il record non ha una chiave valida.");
      return found;
    }
    if (key === undefined) throw domError("DataError", "Manca la chiave del record.");
    return checkKey(key);
  }

  put(value, key) {
    const tx = this.transaction;
    tx._readOnlyCheck();
    const primaryKey = this._keyOf(value, key);
    const copied = jsonCopy(value);
    return tx._request(this, () => {
      checkUnique(tx, this.name, copied, primaryKey);
      tx._set(this.name, primaryKey, copied);
      return primaryKey;
    });
  }

  add(value, key) {
    const tx = this.transaction;
    tx._readOnlyCheck();
    const primaryKey = this._keyOf(value, key);
    const copied = jsonCopy(value);
    return tx._request(this, () => {
      if (tx._has(this.name, primaryKey)) throw domError("ConstraintError", "Esiste già un record con questa chiave.");
      checkUnique(tx, this.name, copied, primaryKey);
      tx._set(this.name, primaryKey, copied);
      return primaryKey;
    });
  }

  delete(query) {
    const tx = this.transaction;
    tx._readOnlyCheck();
    const range = toRange(query);
    if (!range) throw domError("DataError", "delete() vuole una chiave o un intervallo.");
    return tx._request(this, () => {
      for (const key of tx._keys(this.name)) if (inRange(key, range)) tx._delete(this.name, key);
      return undefined;
    });
  }

  clear() {
    const tx = this.transaction;
    tx._readOnlyCheck();
    return tx._request(this, () => {
      for (const key of tx._keys(this.name)) tx._delete(this.name, key);
      return undefined;
    });
  }

  index(name) {
    if (!this.indexNames.contains(name)) throw domError("NotFoundError", `Indice «${name}» assente.`);
    return new RecordIndex(this, name);
  }

  createIndex(name, keyPath, options = {}) {
    const tx = this.transaction;
    if (tx.mode !== "versionchange") throw domError("InvalidStateError", "Indici solo durante l'aggiornamento.");
    const indexes = tx.db._schema.stores[this.name].indexes;
    if (indexes[name]) throw domError("ConstraintError", `Indice «${name}» già presente.`);
    if (options?.multiEntry) throw domError("NotSupportedError", "multiEntry non disponibile.");
    indexes[name] = { keyPath: Array.isArray(keyPath) ? [...keyPath] : String(keyPath), unique: !!options?.unique };
    this.indexNames = nameList(Object.keys(indexes));
    return new RecordIndex(this, name);
  }

  deleteIndex(name) {
    const tx = this.transaction;
    if (tx.mode !== "versionchange") throw domError("InvalidStateError", "Indici solo durante l'aggiornamento.");
    delete tx.db._schema.stores[this.name].indexes[name];
    this.indexNames = nameList(Object.keys(tx.db._schema.stores[this.name].indexes));
  }
}

// --- Connections -------------------------------------------------------------------------------------------------

class RecordConnection {
  constructor(name, archive, schema) {
    this.name = name;
    this._archive = archive;
    this._schema = schema;
    this._closed = false;
    this._upgrade = null;
    this.onversionchange = null;
    this.onclose = null;
    this.onabort = null;
    this.onerror = null;
    bindMethods(this);
  }

  get version() {
    return this._schema.version;
  }

  get objectStoreNames() {
    return nameList(Object.keys(this._schema.stores));
  }

  transaction(storeNames, mode = "readonly", options = {}) {
    if (this._closed) throw domError("InvalidStateError", "Connessione chiusa.");
    if (this._upgrade) throw domError("InvalidStateError", "Aggiornamento del database in corso.");
    if (mode !== "readonly" && mode !== "readwrite") throw domError("TypeError", `Modo «${mode}» non valido.`);
    const names = [...new Set(typeof storeNames === "string" ? [storeNames] : [...storeNames])];
    if (!names.length) throw domError("InvalidAccessError", "Nessun archivio nella transazione.");
    for (const name of names) {
      if (!this._schema.stores[name]) throw domError("NotFoundError", `Archivio «${name}» assente.`);
    }
    const tx = new RecordTransaction(this, names, mode, options);
    this._archive.exclusive(() => tx._run(), globalThis.window).catch(report);
    return tx;
  }

  createObjectStore(name, options = {}) {
    const tx = this._upgrade;
    if (!tx) throw domError("InvalidStateError", "Archivi solo durante l'aggiornamento.");
    if (this._schema.stores[name]) throw domError("ConstraintError", `Archivio «${name}» già presente.`);
    if (options?.autoIncrement) throw domError("NotSupportedError", "autoIncrement non disponibile.");
    const keyPath = options?.keyPath === undefined || options?.keyPath === null
      ? null
      : Array.isArray(options.keyPath) ? [...options.keyPath] : String(options.keyPath);
    this._schema.stores[name] = { keyPath, indexes: {} };
    tx.objectStoreNames = nameList(Object.keys(this._schema.stores));
    return new RecordStore(tx, name);
  }

  deleteObjectStore(name) {
    const tx = this._upgrade;
    if (!tx) throw domError("InvalidStateError", "Archivi solo durante l'aggiornamento.");
    if (!this._schema.stores[name]) throw domError("NotFoundError", `Archivio «${name}» assente.`);
    for (const key of tx._keys(name)) tx._delete(name, key);
    delete this._schema.stores[name];
    tx.objectStoreNames = nameList(Object.keys(this._schema.stores));
  }

  close() {
    this._closed = true;
  }
}

/**
 * The database of Take Initiative's records on the host's memory. placeOf(name) says where a database lives:
 * "campaign" or "library". The answer has IndexedDB's open().
 */
export function createRecordDatabase(memory, { placeOf = () => "campaign", prepare = null } = {}) {
  function open(name, version) {
    if (version !== undefined && !(Number.isInteger(version) && version > 0)) {
      throw new TypeError("Versione del database non valida.");
    }
    const request = makeRequest(null, null);
    request.onupgradeneeded = null;
    request.onblocked = null;
    const fail = (error) => {
      request.readyState = "done";
      request.result = undefined;
      request.error = error;
      request.transaction = null;
      try { request.onerror?.(makeEvent("error", request)); } catch (thrown) { report(thrown); }
    };
    (async () => {
      let archive;
      try {
        archive = await memory.open(placeOf(String(name)), String(name));
      } catch (error) {
        fail(error instanceof Error ? error : domError("UnknownError", String(error)));
        return;
      }
      await archive.exclusive(async () => {
        // L1b-3: what the archive must hold before a page reads it (the browser's records, once). A failure is
        // reported and the open goes on with what the server has.
        if (prepare) {
          try { await prepare(String(name), archive); } catch (error) { report(error); }
        }
        const stored = archive.get(SCHEMA_KEY);
        const schema = stored && typeof stored === "object" && stored.stores ? stored : emptySchema();
        const oldVersion = Number(schema.version) || 0;
        const newVersion = version ?? (oldVersion || 1);
        if (newVersion < oldVersion) {
          fail(domError("VersionError", `Il database «${name}» è già alla versione ${oldVersion}.`));
          return;
        }
        const db = new RecordConnection(String(name), archive, schema);
        if (newVersion > oldVersion) {
          const before = copySchema(schema);
          db._schema = copySchema(schema);
          db._schema.version = newVersion;
          const tx = new RecordTransaction(db, Object.keys(db._schema.stores), "versionchange");
          db._upgrade = tx;
          let aborted = false;
          db._afterAbort = () => { aborted = true; db._schema = before; };
          request.readyState = "done";
          request.result = db;
          request.transaction = tx;
          try {
            request.onupgradeneeded?.(makeEvent("upgradeneeded", request, { oldVersion, newVersion }));
          } catch (thrown) {
            report(thrown);
            if (tx._state === "active") tx._abort(domError("AbortError", "Errore nell'aggiornamento."));
          }
          await tx._run();
          db._upgrade = null;
          db._afterAbort = null;
          if (aborted) {
            db._closed = true;
            fail(domError("AbortError", "Aggiornamento del database annullato."));
            return;
          }
          request.transaction = null;
        }
        request.readyState = "done";
        request.result = db;
        request.error = null;
        await task();
        try { request.onsuccess?.(makeEvent("success", request)); } catch (thrown) { report(thrown); }
      }, globalThis.window);
    })().catch((error) => fail(error instanceof Error ? error : domError("UnknownError", String(error))));
    return request;
  }

  return Object.freeze({
    open,
    cmp: (a, b) => compareKeys(checkKey(a), checkKey(b)),
  });
}

// Chunks of one merge: below the server's limits of a request (96 MB, 20,000 changes).
const MERGE_CHUNK_BYTES = 24 * 1024 * 1024;
const MERGE_CHUNK_CHANGES = 5000;

/**
 * L1b-3 (F5-D13–F5-D15 (a)): records from elsewhere into a database's archive, inside its exclusive turn. source:
 * { version, stores: { name: { keyPath, indexes: { name: { keyPath, unique } }, records } } }. A record the archive
 * lacks is added; one it has stays, unless choose(store, held, incoming) gives the value to put in its place. The
 * archive's schema stays; the stores it lacks are added; without a schema it takes the source's. Written in chunks:
 * every chunk adds or replaces whole records, so a merge stopped half way and done again gives the same result.
 * { added, replaced }.
 */
export async function mergeIntoArchive(archive, source, { choose = () => undefined } = {}) {
  const held = archive.get(SCHEMA_KEY);
  const hasSchema = !!(held && typeof held === "object" && held.stores);
  if (!hasSchema && !Object.keys(source?.stores || {}).length) return { added: 0, replaced: 0 };
  const schema = hasSchema ? copySchema(held) : { version: Number(source?.version) || 1, stores: {} };
  let schemaChanged = !hasSchema;
  for (const [name, store] of Object.entries(source?.stores || {})) {
    if (schema.stores[name] || store?.keyPath === null || store?.keyPath === undefined) continue;
    schema.stores[name] = {
      keyPath: Array.isArray(store.keyPath) ? [...store.keyPath] : String(store.keyPath),
      indexes: Object.fromEntries(Object.entries(store.indexes || {}).map(([index, value]) => [index, {
        keyPath: Array.isArray(value?.keyPath) ? [...value.keyPath] : String(value?.keyPath ?? ""),
        unique: !!value?.unique,
      }])),
    };
    schemaChanged = true;
  }
  const chunks = [[]];
  let bytes = 0;
  const push = (change) => {
    const size = change.value === undefined ? change.key.length : JSON.stringify(change.value).length + change.key.length;
    if (chunks.at(-1).length && (bytes + size > MERGE_CHUNK_BYTES || chunks.at(-1).length >= MERGE_CHUNK_CHANGES)) {
      chunks.push([]);
      bytes = 0;
    }
    chunks.at(-1).push(change);
    bytes += size;
  };
  if (schemaChanged) push({ key: SCHEMA_KEY, value: schema });
  let added = 0;
  let replaced = 0;
  for (const [name, store] of Object.entries(source?.stores || {})) {
    const keyPath = schema.stores[name]?.keyPath;
    if (keyPath === null || keyPath === undefined) continue;
    for (const record of Array.isArray(store?.records) ? store.records : []) {
      const key = keyAtPath(record, keyPath);
      if (key === undefined) continue;
      const id = recordKey(name, key);
      let value;
      try { value = jsonCopy(record); } catch { continue; }
      if (!archive.has(id)) {
        push({ key: id, value });
        added += 1;
        continue;
      }
      const next = choose(name, archive.get(id), value);
      if (next === undefined) continue;
      push({ key: id, value: jsonCopy(next) });
      replaced += 1;
    }
  }
  for (const chunk of chunks) if (chunk.length) await archive.write(chunk);
  return { added, replaced };
}
