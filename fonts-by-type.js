// Replaces sans, serif and mono fonts separately.
//
// Every element is tagged with the type of its original font, and one shared
// stylesheet maps each tag to the user's font. A type without a font is untouched.

var TYPE_ATTRIBUTE = 'data-caf-font-type';
var GENERIC_FAMILY = { sans: 'sans-serif', serif: 'serif', mono: 'monospace' };

// 'Segoe UI, Arial' -> '"Segoe UI", "Arial", sans-serif'
function buildFontStack(fontNames, type) {
  return fontNames.split(',')
    .map(function(name) { return name.replace(/["'\\\n]/g, '').trim(); })
    .filter(Boolean)
    .map(function(name) { return '"' + name + '"'; })
    .concat(GENERIC_FAMILY[type])
    .join(', ');
}

function applyFontsByType(fonts) {
  var types = Object.keys(GENERIC_FAMILY).filter(function(type) {
    return fonts[type] && fonts[type].trim();
  });
  if (!types.length) return;

  var sheet = new CSSStyleSheet();
  var typeCache = new Map();
  types.forEach(function(type) {
    var stack = buildFontStack(fonts[type], type);
    // The :not(#id) only raises specificity, to win over the site's own !important rules.
    sheet.insertRule('[' + TYPE_ATTRIBUTE + '="' + type + '"]:not(#caf-none)' +
      '{font-family:' + stack + '!important}');
    // New elements can inherit a font we already replaced; keep its original type.
    typeCache.set(parseFamilies(stack).join(), type);
  });

  // Rich text editors watch their content and redraw it when an attribute changes, and
  // may save our tags with the text. Tag only the editor itself; its content inherits.
  function isInsideEditor(element) {
    var parent = element.parentElement;
    return element.isContentEditable && !!parent && parent.isContentEditable;
  }

  function typeOf(element) {
    if (isInsideEditor(element)) return null;
    var family = getComputedStyle(element).fontFamily;
    if (!typeCache.has(family)) {
      var key = parseFamilies(family).join();
      typeCache.set(family, typeCache.has(key) ? typeCache.get(key) : classifyFamilies(family));
    }
    return typeCache.get(family);
  }

  var roots = new Set();
  var observer = new MutationObserver(onMutations);

  function addRoot(root) {
    // Sites can overwrite this list, so check it every time.
    if (!root.adoptedStyleSheets.includes(sheet)) {
      root.adoptedStyleSheets = root.adoptedStyleSheets.concat(sheet);
    }
    if (roots.has(root)) return;
    roots.add(root);
    observer.observe(root, { childList: true, subtree: true });
    // Stylesheets that arrive late can change what the original fonts are.
    // Load events do not leave a shadow root, so every root needs its own listener.
    root.addEventListener('load', function(event) {
      if (event.target.nodeName === 'LINK') scheduleRescan();
    }, true);
  }

  // Collects an element and its descendants, including those in shadow roots.
  function collect(node, found) {
    if (node.nodeType === Node.ELEMENT_NODE) visit(node);
    node.querySelectorAll('*').forEach(visit);

    function visit(element) {
      found.add(element);
      var shadow = element instanceof HTMLElement && chrome.dom.openOrClosedShadowRoot(element);
      if (shadow) {
        addRoot(shadow);
        collect(shadow, found);
      }
    }
  }

  // Reads every style before writing any tag, so the browser recalculates styles only once.
  function tag(elements) {
    var changes = [];
    elements.forEach(function(element) {
      var type = typeOf(element);
      if (element.getAttribute(TYPE_ATTRIBUTE) !== type) changes.push([element, type]);
    });
    return function write() {
      changes.forEach(function(change) {
        if (change[1]) change[0].setAttribute(TYPE_ATTRIBUTE, change[1]);
        else change[0].removeAttribute(TYPE_ATTRIBUTE);
      });
    };
  }

  // Turns our stylesheet off for a moment to see the site's original fonts.
  function rescanAll() {
    pending.clear();
    addRoot(document);
    var elements = new Set();
    collect(document, elements);
    sheet.disabled = true;
    var write = tag(elements);
    sheet.disabled = false;
    write();
  }

  var rescanTimer = null;
  function scheduleRescan() {
    if (rescanTimer) return;
    rescanTimer = setTimeout(function() {
      rescanTimer = null;
      rescanAll();
    }, 300);
  }

  var pending = new Set();
  var frameRequested = false;

  function onMutations(mutations) {
    mutations.forEach(function(mutation) {
      if (mutation.target.nodeName === 'STYLE') checkStyle(mutation.target);
      mutation.addedNodes.forEach(function(node) {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.nodeName === 'STYLE') checkStyle(node);
        else {
          node.querySelectorAll('style').forEach(checkStyle);
          pending.add(node);
        }
      });
    });
    if (pending.size && !frameRequested) {
      frameRequested = true;
      requestAnimationFrame(flushPending);
    }
  }

  function checkStyle(style) {
    if (style.textContent.includes('font')) scheduleRescan();
  }

  function flushPending() {
    frameRequested = false;
    addRoot(document);
    var elements = new Set();
    pending.forEach(function(node) {
      if (node.isConnected) collect(node, elements);
    });
    pending.clear();
    tag(elements)();
  }

  rescanAll();
  window.addEventListener('load', scheduleRescan);
}
