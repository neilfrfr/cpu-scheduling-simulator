/*
 * app.js
 * Everything the user sees: the editable table, validation, and drawing the results.
 * The scheduling itself happens in scheduler.js.
 */

// Sample data from the project guidelines.
const SAMPLE_DATA = [
  { at: 0, bt: 15, priority: 3 },
  { at: 1, bt: 8, priority: 2 },
  { at: 2, bt: 6, priority: 1 },
  { at: 3, bt: 10, priority: 4 },
  { at: 4, bt: 12, priority: 5 },
  { at: 6, bt: 7, priority: 2 }
];

const ALGORITHM_NAMES = {
  fcfs: "First Come, First Served",
  sjf: "Shortest Job First (non-preemptive)",
  priority: "Priority (non-preemptive)",
  rr: "Round Robin (preemptive)"
};

// One color per process. The same color is used in the input table, the Gantt chart and the results.
const COLORS = ["#3b5bdb", "#2f9e44", "#e8590c", "#9c36b5", "#c92a2a", "#0c8599",
                "#d6336c", "#5c940d", "#6741d9", "#b35c00", "#087f5b", "#1971c2"];

const FIELD_LABELS = { at: "Arrival Time", bt: "Burst Time", priority: "Priority" };

const REMOVE_ICON =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
  '<path d="M4 4l8 8M12 4l-8 8"/></svg>';

const processBody = document.getElementById("process-body");
const processCount = document.getElementById("process-count");
const tqReveal = document.getElementById("tq-label");
const tqInput = document.getElementById("tq");
const errorsBox = document.getElementById("errors");
const outputSection = document.getElementById("output");
const emptyState = document.getElementById("empty-state");
const staleBadge = document.getElementById("stale-badge");

// True after the user has pressed Run once with errors. From then on, the error list updates while they type.
let showLiveErrors = false;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Algorithm selection ---------- */

function selectedAlgorithm() {
  return document.querySelector('input[name="algorithm"]:checked').value;
}

function setAlgorithm(value) {
  document.querySelector('input[name="algorithm"][value="' + value + '"]').checked = true;
  syncAlgorithmUI();
}

// Highlights the chosen algorithm. The Time Quantum field is only shown (and only validated) for Round Robin.
function syncAlgorithmUI() {
  const algorithm = selectedAlgorithm();
  document.querySelectorAll(".algo-option").forEach(function (option) {
    option.classList.toggle("is-selected", option.querySelector("input").value === algorithm);
  });
  const isRR = algorithm === "rr";
  tqReveal.dataset.open = String(isRR);
  tqReveal.inert = !isRR;
}

/* ---------- Process table ---------- */

function colorFor(id) {
  const num = Number(id.slice(1));
  return COLORS[(num - 1) % COLORS.length];
}

function makeInput(field, value) {
  const input = document.createElement("input");
  input.type = "text";          // text + numeric keyboard: no spinner arrows, no accidental scroll-wheel changes
  input.inputMode = "numeric";
  input.autocomplete = "off";
  input.className = "cell-input " + field;
  input.dataset.field = field;
  input.value = value;
  return input;
}

// Adds one row to the input table. `isNew` is true when the user clicked "Add process".
function addRow(values, isNew) {
  const v = values || { at: "", bt: "", priority: "" };
  const row = document.createElement("tr");
  if (isNew) row.className = "is-new";

  const idCell = document.createElement("td");
  idCell.innerHTML = '<span class="pid"><span class="swatch"></span><span class="pid-text"></span></span>';
  row.appendChild(idCell);

  ["at", "bt", "priority"].forEach(function (field) {
    const td = document.createElement("td");
    td.appendChild(makeInput(field, v[field]));
    row.appendChild(td);
  });

  const removeCell = document.createElement("td");
  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "icon-btn remove";
  removeBtn.innerHTML = REMOVE_ICON;
  removeBtn.addEventListener("click", function () { removeRow(row); });
  removeCell.appendChild(removeBtn);
  row.appendChild(removeCell);

  processBody.appendChild(row);
  renumberRows();
  return row;
}

function removeRow(row) {
  if (processBody.rows.length <= 1) return;
  // Keep keyboard focus nearby so the user does not lose their place.
  const next = row.nextElementSibling || row.previousElementSibling;
  row.remove();
  renumberRows();
  if (next) next.querySelector(".remove").focus();
  inputsChanged();
}

// Process IDs are assigned automatically: P1, P2, P3, ...
function renumberRows() {
  const rows = Array.from(processBody.rows);
  rows.forEach(function (row, i) {
    const id = "P" + (i + 1);
    row.querySelector(".pid-text").textContent = id;
    row.querySelector(".swatch").style.background = colorFor(id);
    row.querySelectorAll(".cell-input").forEach(function (input) {
      input.setAttribute("aria-label", id + " " + FIELD_LABELS[input.dataset.field] + " (ms)");
    });
    const removeBtn = row.querySelector(".remove");
    removeBtn.setAttribute("aria-label", "Remove " + id);
    removeBtn.title = rows.length <= 1 ? "At least one process is required" : "Remove " + id;
    removeBtn.disabled = rows.length <= 1;
  });
  processCount.textContent = rows.length + (rows.length === 1 ? " process" : " processes");
}

function loadSample() {
  processBody.innerHTML = "";
  SAMPLE_DATA.forEach(function (values) { addRow(values, false); });
  tqInput.value = 4;
}

/* ---------- Validation ---------- */

function isWholeNumber(text) {
  return /^\d+$/.test(String(text).trim());
}

// Returns an error message for one input, or "" if the value is valid.
function checkValue(field, text) {
  const value = String(text).trim();
  if (value === "") return "is required.";
  if (field === "at") {
    if (!isWholeNumber(value)) return "must be a whole number 0 or greater.";
  } else if (field === "bt") {
    if (!isWholeNumber(value) || Number(value) <= 0) return "must be a whole number greater than 0.";
  } else {
    // priority and tq
    if (!isWholeNumber(value) || Number(value) <= 0) return "must be a positive whole number.";
  }
  return "";
}

function labelFor(input) {
  if (input === tqInput) return "Time Quantum";
  const id = input.closest("tr").querySelector(".pid-text").textContent;
  return id + " " + FIELD_LABELS[input.dataset.field];
}

// Marks a single input as valid or invalid. Returns the error message ("" when valid).
function validateInput(input) {
  const field = input === tqInput ? "tq" : input.dataset.field;
  const problem = checkValue(field, input.value);
  const message = problem ? labelFor(input) + " " + problem : "";
  input.setAttribute("aria-invalid", problem ? "true" : "false");
  input.title = message;
  return message;
}

// Reads the table and checks every value. Returns { processes, tq, errors }.
// Each error is { input, message } so the error list can jump to the field.
function readInputs() {
  const errors = [];
  const processes = [];

  Array.from(processBody.rows).forEach(function (row, i) {
    const p = { id: "P" + (i + 1), num: i + 1 };
    row.querySelectorAll(".cell-input").forEach(function (input) {
      const message = validateInput(input);
      if (message) errors.push({ input: input, message: message });
      p[input.dataset.field] = Number(input.value.trim());
    });
    processes.push(p);
  });

  let tq = null;
  if (selectedAlgorithm() === "rr") {
    const message = validateInput(tqInput);
    if (message) errors.push({ input: tqInput, message: message });
    else tq = Number(tqInput.value.trim());
  } else {
    tqInput.setAttribute("aria-invalid", "false");
  }

  return { processes: processes, tq: tq, errors: errors };
}

function showErrors(list) {
  errorsBox.innerHTML = "";
  const title = document.createElement("p");
  title.className = "errors-title";
  title.textContent = list.length === 1 ? "Fix 1 value to run:" : "Fix " + list.length + " values to run:";
  const ul = document.createElement("ul");
  list.forEach(function (err) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = err.message;
    btn.addEventListener("click", function () { err.input.focus(); err.input.select(); });
    li.appendChild(btn);
    ul.appendChild(li);
  });
  errorsBox.append(title, ul);
  errorsBox.hidden = false;
}

function hideErrors() {
  errorsBox.hidden = true;
  errorsBox.innerHTML = "";
}

/* ---------- Output ---------- */

function formatMs(value) {
  return value.toFixed(2) + " ms";
}

// Draws the Gantt chart. Block widths are proportional to their duration.
function renderGantt(segments, animate) {
  const gantt = document.getElementById("gantt");
  gantt.innerHTML = "";
  const row = document.createElement("div");
  row.className = "gantt-row";

  segments.forEach(function (seg, i) {
    const block = document.createElement("div");
    const duration = seg.end - seg.start;
    block.className = "gantt-block" + (seg.id === "Idle" ? " idle" : "");
    block.style.flex = duration + " 0 0";
    if (seg.id !== "Idle") block.style.background = colorFor(seg.id);
    block.title = seg.id + ": " + seg.start + " ms to " + seg.end + " ms (" + duration + " ms)";

    let html = seg.id + '<span class="gantt-time start">' + seg.start + ' ms</span>';
    if (i === segments.length - 1) {
      html += '<span class="gantt-time end">' + seg.end + ' ms</span>';
    }
    block.innerHTML = html;
    row.appendChild(block);
  });

  gantt.appendChild(row);

  // Reveal left to right, so the chart reads as time passing.
  // Skipped for keyboard runs (they should feel instant) and for reduced motion.
  if (animate && !reduceMotion.matches && row.animate) {
    row.animate(
      [{ clipPath: "inset(-40px 100% -40px -40px)" }, { clipPath: "inset(-40px -40px -40px -40px)" }],
      { duration: 520, easing: "cubic-bezier(0.77, 0, 0.175, 1)" }
    );
  }
}

function renderResults(results) {
  const body = document.getElementById("results-body");
  body.innerHTML = results.map(function (r) {
    return "<tr>" +
      '<td><span class="pid"><span class="swatch" style="background:' + colorFor(r.id) + '"></span>' + r.id + "</span></td>" +
      "<td>" + r.at + "</td>" +
      "<td>" + r.bt + "</td>" +
      "<td>" + r.priority + "</td>" +
      "<td><strong>" + r.ct + "</strong></td>" +
      '<td><span class="calc">' + r.ct + " − " + r.at + " =</span><strong>" + r.tat + "</strong></td>" +
      '<td><span class="calc">' + r.tat + " − " + r.bt + " =</span><strong>" + r.wt + "</strong></td>" +
      "</tr>";
  }).join("");
}

function renderSummary(summary, count) {
  const items = [
    { label: "Total Waiting Time (TWT)", value: summary.twt, formula: "Sum of all WT" },
    { label: "Average Waiting Time (AWT)", value: summary.awt, formula: summary.twt + " ÷ " + count },
    { label: "Total Turnaround Time (TTAT)", value: summary.ttat, formula: "Sum of all TAT" },
    { label: "Average Turnaround Time (ATAT)", value: summary.atat, formula: summary.ttat + " ÷ " + count }
  ];
  document.getElementById("summary").innerHTML = items.map(function (item) {
    return '<div class="summary-item">' +
      '<div class="label">' + item.label + "</div>" +
      '<div class="value">' + item.value.toFixed(2) + "<small>ms</small></div>" +
      '<div class="formula">' + item.formula + "</div>" +
      "</div>";
  }).join("");
}

function setStale(stale) {
  outputSection.dataset.stale = String(stale);
  staleBadge.hidden = !stale;
}

function showOutput() {
  outputSection.classList.remove("hidden");
  emptyState.classList.add("hidden");
}

function hideOutput() {
  outputSection.classList.add("hidden");
  emptyState.classList.remove("hidden");
  setStale(false);
}

// `animate` is false when the run came from the keyboard.
function runSimulation(animate) {
  const input = readInputs();
  if (input.errors.length > 0) {
    showLiveErrors = true;
    showErrors(input.errors);
    input.errors[0].input.focus();
    hideOutput();
    return;
  }
  showLiveErrors = false;
  hideErrors();

  const algorithm = selectedAlgorithm();
  const output = simulate(algorithm, input.processes, input.tq);

  let name = ALGORITHM_NAMES[algorithm];
  if (algorithm === "rr") name += " · Time Quantum = " + input.tq + " ms";
  document.getElementById("algo-name").textContent = name;

  const wasVisible = !outputSection.classList.contains("hidden");
  showOutput();
  setStale(false);
  renderGantt(output.segments, animate);
  renderResults(output.results);
  renderSummary(output.summary, output.results.length);

  // On the first run, bring the results into view (they may be below the fold).
  if (!wasVisible && animate) {
    outputSection.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
  }
}

function clearResults() {
  hideOutput();
  hideErrors();
  showLiveErrors = false;
  document.querySelectorAll('[aria-invalid="true"]').forEach(function (el) {
    el.setAttribute("aria-invalid", "false");
    el.title = "";
  });
}

// Called whenever an input, the algorithm or the time quantum changes.
function inputsChanged() {
  if (!outputSection.classList.contains("hidden")) setStale(true);
  if (showLiveErrors) {
    const errors = readInputs().errors;
    if (errors.length > 0) showErrors(errors);
    else hideErrors();
  }
}

/* ---------- Event wiring ---------- */

document.getElementById("add-btn").addEventListener("click", function () {
  const row = addRow(null, true);
  row.querySelector(".cell-input").focus();
  inputsChanged();
});

// event.detail is 0 when the button was pressed with the keyboard.
document.getElementById("run-btn").addEventListener("click", function (event) {
  runSimulation(event.detail !== 0);
});

document.getElementById("clear-btn").addEventListener("click", clearResults);

document.getElementById("reset-btn").addEventListener("click", function () {
  loadSample();
  setAlgorithm("fcfs");
  clearResults();
});

document.getElementById("algorithm").addEventListener("change", function () {
  syncAlgorithmUI();
  inputsChanged();
});

// Typing in the table: re-check a field once the user has left it, and live after a failed run.
processBody.addEventListener("input", function (event) {
  if (!event.target.classList.contains("cell-input")) return;
  if (event.target.getAttribute("aria-invalid") === "true") validateInput(event.target);
  inputsChanged();
});
processBody.addEventListener("focusout", function (event) {
  if (event.target.classList.contains("cell-input")) validateInput(event.target);
});
tqInput.addEventListener("input", function () {
  if (tqInput.getAttribute("aria-invalid") === "true") validateInput(tqInput);
  inputsChanged();
});
tqInput.addEventListener("focusout", function () { validateInput(tqInput); });

// Enter in any field runs the simulation.
document.querySelector("main").addEventListener("keydown", function (event) {
  if (event.key === "Enter" && event.target.tagName === "INPUT" && event.target.type !== "radio") {
    event.preventDefault();
    runSimulation(false);
  }
});

loadSample();
syncAlgorithmUI();
