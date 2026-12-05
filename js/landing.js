/*
 * landing.js
 * Landing page: the hero Gantt chart, the four algorithm strips and the algorithm
 * detail panel. Everything is computed with the real scheduler (scheduler.js) on the
 * sample data (data.js), so the page can never disagree with the simulator.
 */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const SAMPLE_TQ = 4;

/* ---------- Charts ---------- */

// Full Gantt chart: same markup and styles as the simulator's chart.
function buildGanttRow(segments) {
  const row = document.createElement("div");
  row.className = "gantt-row";
  segments.forEach(function (seg, i) {
    const block = document.createElement("div");
    block.className = "gantt-block" + (seg.id === "Idle" ? " idle" : "");
    block.style.flex = (seg.end - seg.start) + " 0 0";
    if (seg.id !== "Idle") block.style.background = colorFor(seg.id);
    block.title = seg.id + ": " + seg.start + " to " + seg.end + " ms";

    let html = (seg.end - seg.start >= 3 ? seg.id : "") + '<span class="gantt-time start">' + seg.start + "</span>";
    if (i === segments.length - 1) html += '<span class="gantt-time end">' + seg.end + " ms</span>";
    block.innerHTML = html;
    row.appendChild(block);
  });
  return row;
}

// Reveal left to right, so the chart reads as time passing.
function revealRow(row, delay) {
  if (reduceMotion.matches || !row.animate) return;
  row.animate(
    [{ clipPath: "inset(-40px 100% -40px -40px)" }, { clipPath: "inset(-40px -40px -40px -40px)" }],
    { duration: 900, delay: delay || 0, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "backwards" }
  );
}

function drawHero() {
  const output = simulate("fcfs", sampleProcesses(), null);
  const row = buildGanttRow(output.segments);
  document.getElementById("hero-gantt").appendChild(row);
  document.getElementById("hero-status").textContent =
    output.results.length + " processes · AWT " + output.summary.awt.toFixed(2) + " ms";
  revealRow(row, 250);
}

// Small strip for each algorithm card.
function drawStrip(el) {
  const algorithm = el.dataset.algorithm;
  const tq = el.dataset.tq ? Number(el.dataset.tq) : null;
  const output = simulate(algorithm, sampleProcesses(), tq);
  const end = output.segments[output.segments.length - 1].end;

  const bar = document.createElement("div");
  bar.className = "strip-bar";
  output.segments.forEach(function (seg) {
    const duration = seg.end - seg.start;
    const block = document.createElement("span");
    block.className = seg.id === "Idle" ? "idle" : "";
    block.style.flex = duration + " 0 0";
    if (seg.id !== "Idle") block.style.background = colorFor(seg.id);
    block.title = seg.id + ": " + seg.start + " to " + seg.end + " ms";
    if (duration >= 5) block.textContent = seg.id;
    bar.appendChild(block);
  });

  const meta = document.createElement("div");
  meta.className = "strip-meta";
  meta.innerHTML = "<span>0</span><span>" + (tq ? "q = " + tq + " ms · " : "") +
    "AWT " + output.summary.awt.toFixed(2) + " ms</span><span>" + end + "</span>";

  el.append(bar, meta);
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", "Order: " + output.segments.map(function (s) { return s.id; }).join(", ") +
    ". Average waiting time " + output.summary.awt.toFixed(2) + " ms.");
}

/* ---------- Algorithm explanations ---------- */

const ALGORITHMS = {
  fcfs: {
    tag: "FCFS",
    name: "First Come, First Served",
    preemptive: false,
    decides: "Processes run in the order they arrive. When the CPU is free it takes the process that has been waiting the longest, and that process keeps the CPU until it finishes.",
    rule: "Ties: the earlier arrival time wins, then the lower process ID.",
    good: ["Simplest to understand and implement", "Fair by arrival order: no process is ever skipped"],
    watch: ["Convoy effect: short jobs wait behind long ones", "Average waiting time is often the highest of the non-preemptive three"]
  },
  sjf: {
    tag: "SJF",
    name: "Shortest Job First",
    preemptive: false,
    decides: "Whenever the CPU becomes free, it looks at every process that has already arrived and picks the one with the shortest burst time. That process then runs to completion.",
    rule: "Ties: the earlier arrival time wins, then the lower process ID.",
    good: ["Lowest average waiting time of the non-preemptive algorithms", "Short jobs finish quickly"],
    watch: ["Needs every burst time in advance", "Long jobs can keep getting pushed back (starvation)"]
  },
  priority: {
    tag: "PRIO",
    name: "Priority",
    preemptive: false,
    decides: "Whenever the CPU becomes free, it picks the arrived process with the best priority. Priority 1 is the highest. The chosen process runs to completion.",
    rule: "Ties: the earlier arrival time wins, then the lower process ID.",
    good: ["Important work runs first", "Easy to express what matters most"],
    watch: ["Low-priority processes can wait a long time if higher-priority work keeps arriving", "Priorities must be chosen well"]
  },
  rr: {
    tag: "RR",
    name: "Round Robin",
    preemptive: true,
    decides: "Processes take turns from a first-in, first-out ready queue. Each one runs for at most one time quantum (" + SAMPLE_TQ + " ms here). If it hasn't finished, it goes to the back of the queue.",
    rule: "Processes that arrive during a quantum, or exactly when it ends, join the queue before the preempted process is put back.",
    good: ["Responsive: every process gets the CPU regularly", "No starvation"],
    watch: ["More switching between processes", "Results depend heavily on the quantum: too small wastes time, too large behaves like FCFS"]
  }
};

function listOf(ids, procs, key) {
  return ids.map(function (id) { return id + " (" + procs[id][key] + ")"; }).join(", ");
}

// One explanation line per Gantt segment, derived only from the segments the scheduler produced.
function walkthrough(algorithm, output) {
  const procs = {};
  sampleProcesses().forEach(function (p) { procs[p.id] = p; });
  const done = {};       // ms of CPU each process has had so far
  Object.keys(procs).forEach(function (id) { done[id] = 0; });

  return output.segments.map(function (seg) {
    const t = seg.start;
    if (seg.id === "Idle") return { seg: seg, text: "Nothing has arrived yet, so the CPU is idle." };

    const ready = Object.keys(procs).filter(function (id) {
      return procs[id].at <= t && done[id] < procs[id].bt;
    });
    const others = ready.filter(function (id) { return id !== seg.id; });
    const p = procs[seg.id];
    const ran = seg.end - seg.start;
    let text;

    if (algorithm === "rr") {
      const left = p.bt - done[seg.id] - ran;
      text = left === 0
        ? (done[seg.id] === 0 ? "Runs " + ran + " ms and finishes." : "Runs its last " + ran + " ms and finishes.")
        : "Runs one full " + SAMPLE_TQ + " ms quantum, " + left + " ms left, back of the queue.";
      if (others.length) text += " Waiting: " + others.join(", ") + ".";
    } else if (others.length === 0) {
      text = "Only process waiting, so it runs to completion.";
    } else if (algorithm === "fcfs") {
      text = "Arrived first (at " + p.at + " ms). Waiting behind it: " + others.join(", ") + ".";
    } else if (algorithm === "sjf") {
      text = "Shortest burst of " + listOf(ready, procs, "bt") + ".";
    } else {
      text = "Best priority of " + listOf(ready, procs, "priority") + ".";
    }

    done[seg.id] += ran;
    return { seg: seg, text: text };
  });
}

function bullets(items) {
  return "<ul>" + items.map(function (i) { return "<li>" + i + "</li>"; }).join("") + "</ul>";
}

function renderDetail(algorithm) {
  const info = ALGORITHMS[algorithm];
  const tq = algorithm === "rr" ? SAMPLE_TQ : null;
  const output = simulate(algorithm, sampleProcesses(), tq);
  const steps = walkthrough(algorithm, output);
  const inner = document.getElementById("algo-detail-inner");

  inner.innerHTML =
    '<div class="detail-head">' +
      "<div>" +
        '<span class="algo-tag">' + info.tag + "</span>" +
        '<h3 class="detail-title" id="detail-title">' + info.name + "</h3>" +
      "</div>" +
      '<span class="badge">' + (info.preemptive ? "Preemptive" : "Non-preemptive") + "</span>" +
      '<button type="button" class="icon-btn detail-close" aria-label="Close details">' +
        '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>' +
      "</button>" +
    "</div>" +
    '<div class="detail-body">' +
      '<div class="detail-explain">' +
        '<p class="detail-decides">' + info.decides + "</p>" +
        '<p class="detail-rule">' + info.rule + "</p>" +
        '<div class="detail-lists">' +
          "<div><h4>Good at</h4>" + bullets(info.good) + "</div>" +
          "<div><h4>Watch out for</h4>" + bullets(info.watch) + "</div>" +
        "</div>" +
        '<dl class="detail-stats">' +
          "<div><dt>Average waiting</dt><dd>" + output.summary.awt.toFixed(2) + "<small>ms</small></dd></div>" +
          "<div><dt>Average turnaround</dt><dd>" + output.summary.atat.toFixed(2) + "<small>ms</small></dd></div>" +
        "</dl>" +
        '<a class="btn btn-outline btn-sm" href="simulator.html?algo=' + algorithm + '">Try it in the simulator</a>' +
      "</div>" +
      '<div class="detail-run">' +
        '<h4>Sample data, step by step' + (tq ? " (q = " + tq + " ms)" : "") + "</h4>" +
        '<div class="gantt detail-gantt"></div>' +
        '<ol class="walkthrough">' +
          steps.map(function (s) {
            const color = s.seg.id === "Idle" ? "" : ' style="background:' + colorFor(s.seg.id) + '"';
            return "<li>" +
              '<span class="wt-time">' + s.seg.start + "–" + s.seg.end + "</span>" +
              '<span class="pid"><span class="swatch"' + color + "></span>" + s.seg.id + "</span>" +
              '<span class="wt-text">' + s.text + "</span>" +
            "</li>";
          }).join("") +
        "</ol>" +
      "</div>" +
    "</div>";

  inner.querySelector(".detail-gantt").appendChild(buildGanttRow(output.segments));
  inner.querySelector(".detail-close").addEventListener("click", function () { closeDetail(true); });
  document.getElementById("algo-detail").setAttribute("aria-labelledby", "detail-title");
}

/* ---------- Detail panel: open, switch, close ---------- */

const grid = document.getElementById("algo-grid");
const panel = document.getElementById("algo-detail");
const inner = document.getElementById("algo-detail-inner");
const cards = Array.from(grid.querySelectorAll(".algo-card"));
let openAlgorithm = null;

// Height can't transition to "auto", so animate between measured pixel heights.
function animateHeight(update) {
  const from = panel.getBoundingClientRect().height;
  update();
  const to = panel.dataset.open === "true" ? inner.scrollHeight : 0;
  if (reduceMotion.matches) { panel.style.height = to ? "auto" : "0px"; return; }

  panel.style.height = from + "px";
  panel.getBoundingClientRect(); // apply the start height before changing it
  panel.style.height = to + "px";
  panel.addEventListener("transitionend", function done(e) {
    if (e.target !== panel || e.propertyName !== "height") return;
    panel.removeEventListener("transitionend", done);
    if (panel.dataset.open === "true") panel.style.height = "auto";
  });
}

// Place the panel right after the grid row that holds the chosen card
// (below all four on wide screens, under the card itself on phones).
function placePanel() {
  if (!openAlgorithm) return;
  const index = cards.findIndex(function (c) { return c.dataset.algorithm === openAlgorithm; });
  const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
  const rowEnd = Math.min(Math.ceil((index + 1) / columns) * columns, cards.length) - 1;
  panel.style.order = String(rowEnd * 2 + 1);
}

function setSelected(algorithm) {
  cards.forEach(function (card) {
    const on = card.dataset.algorithm === algorithm;
    card.classList.toggle("is-selected", on);
    card.querySelector(".algo-toggle").setAttribute("aria-expanded", String(on));
  });
}

function scrollPanelIntoView() {
  const rect = panel.getBoundingClientRect();
  if (rect.bottom > window.innerHeight || rect.top < 64) {
    panel.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "nearest" });
  }
}

function openDetail(algorithm) {
  if (openAlgorithm === algorithm) { closeDetail(false); return; }
  const switching = openAlgorithm !== null;
  openAlgorithm = algorithm;
  setSelected(algorithm);
  placePanel();
  panel.inert = false;

  const show = function () {
    animateHeight(function () {
      renderDetail(algorithm);
      panel.dataset.open = "true";
    });
    revealRow(inner.querySelector(".gantt-row"), switching ? 0 : 120);
    inner.classList.remove("is-swapping");
    setTimeout(scrollPanelIntoView, reduceMotion.matches ? 0 : 380);
  };

  if (switching && !reduceMotion.matches) {
    // Crossfade: fade the old explanation out, then swap in the new one.
    inner.classList.add("is-swapping");
    setTimeout(show, 140);
  } else {
    show();
  }
}

function closeDetail(returnFocus) {
  const was = openAlgorithm;
  openAlgorithm = null;
  setSelected(null);
  animateHeight(function () { panel.dataset.open = "false"; });
  panel.inert = true;
  if (returnFocus && was) {
    grid.querySelector('.algo-card[data-algorithm="' + was + '"] .algo-toggle').focus();
  }
}

cards.forEach(function (card, i) {
  card.style.order = String(i * 2);
  card.querySelector(".algo-toggle").addEventListener("click", function () {
    openDetail(card.dataset.algorithm);
  });
});

panel.addEventListener("keydown", function (e) {
  if (e.key === "Escape") closeDetail(true);
});
window.addEventListener("resize", placePanel);

/* ---------- Start ---------- */

drawHero();
document.querySelectorAll(".strip").forEach(drawStrip);
