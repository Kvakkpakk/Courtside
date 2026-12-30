// No page scrolls on a PC (Ola, 24 Dec; docs/built/technical.md, "No scrolling"): a page fits the window, long content is split into tabs or pages, and everything is reached
// from the keyboard. This file is the toolkit: enableFit() (the page fills the window), makeTabs() (the sections of a page as tabs: Left/Right or [ and ], and 1-9),
// makePager() (a long list in pages: PageUp/PageDown, Home/End, Up/Down by a page), and Esc to the main menu.

function isTyping(event) {
  const target = event.target;
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) && !(target instanceof HTMLInputElement && ["checkbox", "radio", "button"].includes(target.type)));
}

// Makes the page fill the window without scrolling. options.home: false leaves out the Esc key.
export function enableFit(options = {}) {
  document.documentElement.classList.add("fit");
  document.body.classList.add("fit");
  if (options.home !== false) {
    window.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !event.defaultPrevented && !isTyping(event) && !location.pathname.endsWith("home.html") && !location.pathname.endsWith("index.html")) {
        location.href = "./home.html";
      }
    });
  }
}

const keyHandlers = new Map();
let anonymous = 0;
// Keys for the page: bindKeys({ "ArrowLeft": function (event) {...} }, id). A handler that returns false lets the key through. Binding again with the same id replaces the earlier map.
export function bindKeys(map, id) {
  keyHandlers.set(id === undefined ? "anonymous-" + (anonymous++) : id, map);
}
window.addEventListener("keydown", function (event) {
  if (event.ctrlKey || event.metaKey || event.altKey || isTyping(event)) {
    return;
  }
  for (const map of keyHandlers.values()) {
    const handler = map[event.key];
    if (handler !== undefined && handler(event) !== false) {
      event.preventDefault();
      return;
    }
  }
});

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

// Tabs: tabs = [{ label, element }] (the elements already exist and are moved into the panel) or [{ label, render(panel) }]. Returns the root element to put in the page.
// The first nine tabs have the keys 1-9 and the arrows and [ ] move between them.
export function makeTabs(tabs, options = {}) {
  const root = make("div", "fit-tabs");
  const bar = make("div", "fit-tabs__bar");
  bar.setAttribute("role", "tablist");
  const panel = make("div", "fit-tabs__panel");
  root.append(bar, panel);
  const buttons = [];
  let current = -1;
  function open(index) {
    if (index < 0 || index >= tabs.length || index === current) {
      return;
    }
    current = index;
    buttons.forEach(function (button, i) {
      button.classList.toggle("fit-tabs__tab--on", i === index);
      button.setAttribute("aria-selected", i === index ? "true" : "false");
    });
    panel.replaceChildren();
    const tab = tabs[index];
    if (tab.element !== undefined) {
      panel.append(tab.element);
    } else {
      tab.render(panel);
    }
    if (options.onOpen !== undefined) {
      options.onOpen(index, tab);
    }
  }
  tabs.forEach(function (tab, index) {
    const button = make("button", "fit-tabs__tab", (index < 9 && options.nested !== true ? (index + 1) + " " : "") + tab.label);
    button.type = "button";
    button.setAttribute("role", "tab");
    button.addEventListener("click", function () { open(index); });
    buttons.push(button);
    bar.append(button);
  });
  const step = function (delta) {
    return function () { open((current + delta + tabs.length) % tabs.length); };
  };
  // options.nested: tabs inside a tab, moved with Up and Down (the number keys stay with the outer tabs). options.id replaces the keys of an earlier version of the same tabs.
  const keys = options.nested === true ? { ArrowUp: step(-1), ArrowDown: step(1) } : { ArrowLeft: step(-1), ArrowRight: step(1), "[": step(-1), "]": step(1) };
  for (let i = 0; i < Math.min(9, tabs.length) && options.nested !== true; i++) {
    keys[String(i + 1)] = function () { open(i); };
  }
  bindKeys(keys, options.id);
  open(options.start === undefined ? 0 : options.start);
  root.open = open;
  return root;
}

// A long list in pages that fill the space they are given. makePager({ count, renderPage(container, from, to), rowHeight }) returns the root; the page size follows the height
// (rowHeight in px, or measured from the first row when it is 0), so a bigger window shows more. Keys: PageDown/PageUp, Home/End, and the arrows when options.arrows is not false.
export function makePager(options) {
  const root = make("div", "fit-pager");
  const body = make("div", "fit-pager__body");
  const footer = make("div", "fit-pager__footer");
  root.append(body, footer);
  let from = 0;
  let size = 10;
  let measured = options.rowHeight || 0;
  function draw() {
    body.replaceChildren();
    options.renderPage(body, from, Math.min(options.count(), from + size));
    if (measured === 0) {
      const row = body.querySelector("[data-row]");
      if (row !== null) {
        measured = row.getBoundingClientRect().height || 0;
        if (measured > 0) {
          fit();
        }
      }
    }
    const pages = Math.max(1, Math.ceil(options.count() / size));
    footer.textContent = options.count() === 0 ? "Nothing to show." : "Rows " + (from + 1) + "-" + Math.min(options.count(), from + size) + " of " + options.count() + " (page " + (Math.floor(from / size) + 1) + " of " + pages + ", PageUp / PageDown)";
  }
  function fit() {
    const header = typeof options.headerHeight === "function" ? options.headerHeight() : options.headerHeight || 0;
    const space = root.clientHeight - footer.offsetHeight - header;
    const rows = measured > 0 ? Math.max(options.minRows === undefined ? 3 : options.minRows, Math.floor(space / measured)) : 10;
    if (rows !== size) {
      size = rows;
      from = Math.floor(from / size) * size;
      draw();
    }
  }
  function go(target) {
    const max = Math.max(0, Math.floor((options.count() - 1) / size) * size);
    from = Math.max(0, Math.min(max, target));
    draw();
  }
  const keys = {
    PageDown: function () { go(from + size); },
    PageUp: function () { go(from - size); },
    Home: function () { go(0); },
    End: function () { go(Infinity); },
  };
  if (options.arrows !== false) {
    keys.ArrowDown = keys.PageDown;
    keys.ArrowUp = keys.PageUp;
  }
  bindKeys(keys);
  new ResizeObserver(fit).observe(root);
  draw();
  root.refresh = function () { from = 0; draw(); };
  root.goTo = go;
  return root;
}
