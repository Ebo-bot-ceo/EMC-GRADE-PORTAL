/* Shared between the browser and server.js: records are synced as small changes,
   so two devices editing different things never overwrite each other. */
(function (root) {
  const BAD = ['__proto__', 'constructor', 'prototype'];
  const isMap = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const byKey = (list, key) => Object.fromEntries((list || []).map(x => [key(x), x]));
  const newest = map => Object.values(map || {}).sort((a, b) => String(b.t).localeCompare(String(a.t)));

  /* App state -> record form (lists that devices add to become maps). */
  function toDoc(state) {
    const { pw, ...rest } = state;
    return JSON.parse(JSON.stringify({
      ...rest,
      students: byKey(state.students, s => s.id),
      log: byKey(state.log, l => [l.t, l.sid, l.a].join('|')),
      importAudit: byKey(state.importAudit, a => [a.t, a.file].join('|')),
    }));
  }
  function fromDoc(doc) {
    const d = JSON.parse(JSON.stringify(doc));
    return { ...d, students: Object.values(d.students || {}), log: newest(d.log), importAudit: newest(d.importAudit) };
  }
  /* The database may reorder object keys, so compare with keys sorted. */
  const stable = v => JSON.stringify(v, (k, x) => isMap(x) ? Object.fromEntries(Object.keys(x).sort().map(n => [n, x[n]])) : x);
  /* Changes that turn `a` into `b`: [path, value] sets, [path] deletes. */
  function diff(a, b, path = [], ops = []) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const p = [...path, k];
      if (!(k in b)) ops.push([p]);
      else if (isMap(a[k]) && isMap(b[k])) diff(a[k], b[k], p, ops);
      /* A new group is saved entry by entry, so devices filling it at once don't overwrite each other. */
      else if (!(k in a) && isMap(b[k])) diff({}, b[k], p, ops);
      else if (stable(a[k]) !== stable(b[k])) ops.push([p, b[k]]);
    }
    return ops;
  }
  function apply(doc, ops) {
    for (const op of ops) {
      const path = op[0];
      if (!Array.isArray(path) || !path.length || path.some(k => typeof k !== 'string' || BAD.includes(k))) throw new Error('Invalid change');
      let node = doc;
      for (const k of path.slice(0, -1)) {
        if (!Object.hasOwn(node, k) || !isMap(node[k])) { if (op.length < 2) { node = null; break; } node[k] = {}; }
        node = node[k];
      }
      if (!node) continue;
      const last = path[path.length - 1];
      if (op.length < 2) delete node[last]; else node[last] = op[1];
    }
    return doc;
  }
  /* Add what only `extra` has, without changing anything `doc` already holds. */
  function missing(doc, extra, path = [], ops = []) {
    for (const k of Object.keys(extra)) {
      if (!(k in doc)) ops.push([[...path, k], extra[k]]);
      else if (isMap(doc[k]) && isMap(extra[k])) missing(doc[k], extra[k], [...path, k], ops);
    }
    return ops;
  }
  /* Unsaved changes are kept on the device with the value each one replaced. */
  const at = (doc, path) => { const v = path.reduce((n, k) => isMap(n) && Object.hasOwn(n, k) ? n[k] : undefined, doc); return v === undefined ? null : stable(v); };
  const pack = (base, ops) => ops.map(op => ({ op, was: at(base, op[0]) }));
  /* Split kept changes: safe to save, or clashing with a newer change from elsewhere. */
  function replay(doc, kept) {
    const safe = [], clashes = [];
    for (const { op, was } of kept) {
      const now = at(doc, op[0]);
      if (now === (op.length < 2 ? null : stable(op[1]))) continue;
      (now === was ? safe : clashes).push(op);
    }
    return { safe, clashes };
  }
  const api = { toDoc, fromDoc, diff, apply, missing, pack, replay };
  if (typeof module !== 'undefined') module.exports = api; else root.Sync = api;
})(this);
