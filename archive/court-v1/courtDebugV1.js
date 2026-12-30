import { startChecks } from "./courtChecksV1.js";

// The debug overlay for the court (Shift+D): every figure gets its id, a ring in red when the court checks flagged it in the last two seconds, and a panel shows the event number
// (the line in the log), the possession, what the event is and the latest violations. Ola can say "event 47" and Claude can go straight to it. It changes nothing in the game.
// It is also on while checks/run_checks.mjs runs (it reads court.checks).

const RECENT_MS = 2000;

export function installDebug(court) {
  if (court.debugInstalled === true) {
    return;
  }
  court.debugInstalled = true;
  const panel = document.createElement("div");
  panel.className = "court-debug";
  panel.hidden = true;
  let frame = 0;
  court.debugOn = false;

  function labels(on) {
    for (const [id, group] of court.tokens) {
      const spin = group._spin;
      if (spin === undefined) {
        continue;
      }
      let text = group._debugText;
      if (on && text === undefined) {
        text = document.createElementNS("http://www.w3.org/2000/svg", "text");
        text.setAttribute("class", "court__debug");
        text.setAttribute("y", "-4.2");
        text.setAttribute("text-anchor", "middle");
        text.setAttribute("font-size", "1.7");
        text.setAttribute("fill", "#ffe14d");
        text.setAttribute("stroke", "#000");
        text.setAttribute("stroke-width", "0.25");
        text.setAttribute("paint-order", "stroke");
        text.setAttribute("pointer-events", "none");
        text.textContent = String(id).replace("referee-", "r").replace("coach-", "c");
        spin.append(text);
        group._debugText = text;
      }
      if (text !== undefined) {
        text.style.display = on ? "" : "none";
      }
    }
  }

  function render(now) {
    if (!court.debugOn) {
      return;
    }
    frame += 1;
    labels(true);
    const checks = court.checks;
    const recent = checks === undefined ? [] : checks.violations.filter((item) => now - item.at < RECENT_MS);
    const flagged = new Set(recent.map((item) => item.id));
    for (const [id, group] of court.tokens) {
      if (group._debugText !== undefined) {
        group._debugText.setAttribute("fill", flagged.has(String(id)) ? "#ff4d4d" : "#ffe14d");
      }
    }
    if (frame % 4 === 0) {
      const log = court.drawLog[court.drawLog.length - 1];
      const lines = [];
      lines.push(log === undefined ? "no picture yet" : "event #" + log.index + " . possession " + log.possession + " . " + log.type + (log.cause === undefined ? "" : " (" + log.cause + ")") + (log.turnStarts ? " . turn" : "") + " . draw " + log.serial);
      if (checks !== undefined) {
        const counts = Object.entries(checks.counts).map(([type, count]) => type + " " + count).join(", ");
        lines.push("flags: " + (counts === "" ? "none" : counts));
        for (const item of checks.violations.slice(-5)) {
          lines.push("#" + item.index + " " + item.type + " " + item.id + " " + item.detail);
        }
      }
      panel.textContent = lines.join("\n");
    }
    requestAnimationFrame(render);
  }

  function toggle() {
    court.debugOn = !court.debugOn;
    panel.hidden = !court.debugOn;
    if (court.debugOn) {
      startChecks(court);
      const host = court.svg.parentNode;
      if (host !== null && panel.parentNode !== host) {
        if (getComputedStyle(host).position === "static") {
          host.style.position = "relative";
        }
        host.append(panel);
      }
      requestAnimationFrame(render);
    } else {
      labels(false);
    }
  }
  court.toggleDebug = toggle;
  document.addEventListener("keydown", function (event) {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (event.shiftKey && event.key === "D") {
      toggle();
    }
  });
}
