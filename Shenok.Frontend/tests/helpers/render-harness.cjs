const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');

// Compile the actual TSX under test while replacing native-only boundaries.
function loadTS(relativePath, mocks = {}, globals = {}) {
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const module = { exports: {} };
    cache.set(filename, module);
    const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
      fileName: filename,
    }).outputText;
    function localRequire(specifier) {
      if (Object.hasOwn(mocks, specifier)) return mocks[specifier];
      if (specifier === 'react-native-svg') return { SvgXml: 'SvgXml' };
      if (specifier === 'expo-linear-gradient') return { LinearGradient: 'LinearGradient' };
      if (!specifier.startsWith('.')) return require(specifier);
      const base = path.resolve(path.dirname(filename), specifier);
      const resolved = [base, base + '.ts', base + '.tsx', base + '.js', path.join(base, 'index.ts')].find((file) => fs.existsSync(file) && fs.statSync(file).isFile());
      if (!resolved) throw new Error('Cannot resolve ' + specifier + ' from ' + filename);
      return load(resolved);
    }
    const context = { setTimeout, clearTimeout, setInterval, clearInterval, ...globals };
    new Function('require', 'module', 'exports', ...Object.keys(context), code)(localRequire, module, module.exports, ...Object.values(context));
    return module.exports;
  }
  return load(path.resolve(root, relativePath));
}

function createHooks() {
  const slots = [];
  let cursor = 0;
  let pending = [];
  const changed = (previous, next) => !previous || !next || previous.length !== next.length || next.some((item, index) => !Object.is(item, previous[index]));
  const React = {
    createElement(type, props, ...children) { return { type, props: { ...props, children: children.length === 1 ? children[0] : children } }; },
    Fragment: 'Fragment',
    useState(initial) {
      const index = cursor++;
      if (!slots[index]) slots[index] = { value: typeof initial === 'function' ? initial() : initial };
      return [slots[index].value, (next) => { slots[index].value = typeof next === 'function' ? next(slots[index].value) : next; }];
    },
    useRef(initial) {
      const index = cursor++;
      if (!slots[index]) slots[index] = { current: initial };
      return slots[index];
    },
    useMemo(factory, deps) {
      const index = cursor++;
      if (!slots[index] || changed(slots[index].deps, deps)) slots[index] = { value: factory(), deps };
      return slots[index].value;
    },
    useCallback(callback, deps) { return React.useMemo(() => callback, deps); },
    useEffect(effect, deps) {
      const index = cursor++;
      if (!slots[index] || changed(slots[index].deps, deps)) {
        const previous = slots[index];
        slots[index] = { deps, cleanup: previous?.cleanup };
        pending.push(() => { previous?.cleanup?.(); slots[index].cleanup = effect(); });
      }
    },
    memo(component) { return component; },
  };
  return {
    React,
    render(Component, props) { cursor = 0; return Component(props); },
    flushEffects() { const effects = pending; pending = []; effects.forEach((effect) => effect()); },
    cleanup() { pending = []; slots.forEach((slot) => slot?.cleanup?.()); },
  };
}

function findAll(tree, predicate) {
  if (Array.isArray(tree)) return tree.flatMap((child) => findAll(child, predicate));
  if (!tree || typeof tree !== 'object') return [];
  return [...(predicate(tree) ? [tree] : []), ...findAll(tree.props?.children, predicate)];
}

const native = new Proxy({ StyleSheet: { create: (styles) => styles, absoluteFill: {} }, Platform: { OS: 'android' }, Linking: { openSettings: async () => {} }, Alert: { alert() {} } }, {
  get(target, key) { return key in target ? target[key] : key; },
});

module.exports = { loadTS, createHooks, findAll, native };
