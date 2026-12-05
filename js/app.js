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
  rr: "Round Robin"
};

// One color per process for the Gantt chart.
const COLORS = ["#2563eb", "#16a34a", "#d97706", "#9333ea", "#dc2626", "#0891b2",
                "#db2777", "#65a30d", "#7c3aed", "#ea580c", "#0d9488", "#4f46e5"];

const processBody = document.getElementById("process-body");
const algorithmSelect = document.getElementById("algorithm");
const tqLabel = document.getElementById("tq-label");
const tqInput = document.getElementById("tq");
const errorsBox = document.getElementById("errors");
const outputSection = document.getElementById("output");

/* ---------- Process table ---------- */

// Adds one row to the input table.
function addRow(values) {
  const v = values || { at: "", bt: "", priority: "" };
  const row = document.createElement("tr");
  row.innerHTML =
    '<td class="pid"></td>' +
    '<td><input type="number" class="at" min="0" step="1" value="' + v.at + '"></td>' +
    '<td><input type="number" class="bt" min="1" step="1" value="' + v.bt + '"></td>' +
    '<td><input type="number" class="priority" min="1" step="1" value="' + v.priority + '"></td>' +
    '<td><button type="button" class="remove">Remove</button></td>';

  row.querySelector(".remove").addEventListener("click", function () {
    if (processBody.rows.length <= 1) {
      showErrors(["At least one process is required."]);
      return;
    }
    row.remove();
    renumberRows();
  });

  processBody.appendChild(row);
  renumberRows();
}

// Process IDs are assigned automatically: P1, P2, P3, ...
function renumberRows() {
  Array.from(processBody.rows).forEach(function (row, i) {
    row.querySelector(".pid").textContent = "P" + (i + 1);
  });
}

function loadSample() {
  processBody.innerHTML = "";
  SAMPLE_DATA.forEach(addRow);
  tqInput.value = 4;
}

/* ---------- Validation ---------- */

function isWholeNumber(text) {
  return /^\d+$/.test(String(text).trim());
}

// Reads the table and checks every value. Returns { processes, tq, errors }.
function readInputs() {
  const errors = [];
  const processes = [];

  document.querySelectorAll("td input").forEach(function (input) {
    input.classList.remove("invalid");
  });
  tqInput.classList.remove("invalid");

  Array.from(processBody.rows).forEach(function (row, i) {
    const id = "P" + (i + 1);
    const atInput = row.querySelector(".at");
    const btInput = row.querySelector(".bt");
    const prInput = row.querySelector(".priority");

    if (!isWholeNumber(atInput.value)) {
      errors.push(id + ": Arrival Time must be a whole number 0 or greater.");
      atInput.classList.add("invalid");
    }
    if (!isWholeNumber(btInput.value) || Number(btInput.value) <= 0) {
      errors.push(id + ": Burst Time must be a whole number greater than 0.");
      btInput.classList.add("invalid");
    }
    if (!isWholeNumber(prInput.value) || Number(prInput.value) <= 0) {
      errors.push(id + ": Priority must be a positive whole number.");
      prInput.classList.add("invalid");
    }

    processes.push({
      id: id,
      num: i + 1,
      at: Number(atInput.value),
      bt: Number(btInput.value),
      priority: Number(prInput.value)
    });
  });

  let tq = null;
  if (algorithmSelect.value === "rr") {
    if (!isWholeNumber(tqInput.value) || Number(tqInput.value) <= 0) {
      errors.push("Time Quantum must be a positive whole number.");
      tqInput.classList.add("invalid");
    } else {
      tq = Number(tqInput.value);
    }
  }

  return { processes: processes, tq: tq, errors: errors };
}

function showErrors(list) {
  errorsBox.innerHTML = "<ul>" + list.map(function (e) { return "<li>" + e + "</li>"; }).join("") + "</ul>";
  errorsBox.classList.remove("hidden");
}

function hideErrors() {
  errorsBox.classList.add("hidden");
  errorsBox.innerHTML = "";
}

/* ---------- Output ---------- */

function formatMs(value) {
  return value.toFixed(2) + " ms";
}

function colorFor(id) {
  const num = Number(id.slice(1));
  return COLORS[(num - 1) % COLORS.length];
}

// Draws the Gantt chart. Block widths are proportional to their duration.
function renderGantt(segments) {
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
}

function renderResults(results) {
  const body = document.getElementById("results-body");
  body.innerHTML = results.map(function (r) {
    return "<tr>" +
      "<td>" + r.id + "</td>" +
      "<td>" + r.at + "</td>" +
      "<td>" + r.bt + "</td>" +
      "<td>" + r.priority + "</td>" +
      "<td>" + r.ct + "</td>" +
      "<td>" + r.ct + " − " + r.at + " = <strong>" + r.tat + "</strong></td>" +
      "<td>" + r.tat + " − " + r.bt + " = <strong>" + r.wt + "</strong></td>" +
      "</tr>";
  }).join("");
}

function renderSummary(summary, count) {
  const items = [
    { label: "Total Waiting Time (TWT)", value: formatMs(summary.twt), formula: "Sum of all WT" },
    { label: "Average Waiting Time (AWT)", value: formatMs(summary.awt),
      formula: summary.twt + " ÷ " + count },
    { label: "Total Turnaround Time (TTAT)", value: formatMs(summary.ttat), formula: "Sum of all TAT" },
    { label: "Average Turnaround Time (ATAT)", value: formatMs(summary.atat),
      formula: summary.ttat + " ÷ " + count }
  ];
  document.getElementById("summary").innerHTML = items.map(function (item) {
    return '<div class="summary-item">' +
      '<div class="label">' + item.label + "</div>" +
      '<div class="value">' + item.value + "</div>" +
      '<div class="formula">' + item.formula + "</div>" +
      "</div>";
  }).join("");
}

function runSimulation() {
  const input = readInputs();
  if (input.errors.length > 0) {
    showErrors(input.errors);
    outputSection.classList.add("hidden");
    return;
  }
  hideErrors();

  const algorithm = algorithmSelect.value;
  const output = simulate(algorithm, input.processes, input.tq);

  let name = ALGORITHM_NAMES[algorithm];
  if (algorithm === "rr") name += ", Time Quantum = " + input.tq + " ms";
  document.getElementById("algo-name").textContent = "— " + name;

  renderGantt(output.segments);
  renderResults(output.results);
  renderSummary(output.summary, output.results.length);
  outputSection.classList.remove("hidden");
}

function clearResults() {
  outputSection.classList.add("hidden");
  hideErrors();
}

/* ---------- Event wiring ---------- */

document.getElementById("add-btn").addEventListener("click", function () { addRow(); });
document.getElementById("run-btn").addEventListener("click", runSimulation);
document.getElementById("clear-btn").addEventListener("click", clearResults);
document.getElementById("reset-btn").addEventListener("click", function () {
  loadSample();
  algorithmSelect.value = "fcfs";
  tqLabel.classList.add("hidden");
  clearResults();
});

algorithmSelect.addEventListener("change", function () {
  tqLabel.classList.toggle("hidden", algorithmSelect.value !== "rr");
});

loadSample();
