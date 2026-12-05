/*
 * landing.js
 * Draws the hero Gantt chart and the four small algorithm strips on the landing page,
 * using the real scheduler (scheduler.js) on the sample data (data.js).
 */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Big chart in the hero: same markup and styles as the simulator's Gantt chart.
function drawHero() {
  const output = simulate("fcfs", sampleProcesses(), null);
  const row = document.createElement("div");
  row.className = "gantt-row";

  output.segments.forEach(function (seg, i) {
    const block = document.createElement("div");
    block.className = "gantt-block" + (seg.id === "Idle" ? " idle" : "");
    block.style.flex = (seg.end - seg.start) + " 0 0";
    if (seg.id !== "Idle") block.style.background = colorFor(seg.id);

    let html = seg.id + '<span class="gantt-time start">' + seg.start + "</span>";
    if (i === output.segments.length - 1) html += '<span class="gantt-time end">' + seg.end + " ms</span>";
    block.innerHTML = html;
    row.appendChild(block);
  });

  document.getElementById("hero-gantt").appendChild(row);
  document.getElementById("hero-status").lastChild.textContent =
    "FCFS · " + output.results.length + " processes · AWT " + output.summary.awt.toFixed(2) + " ms";

  // Reveal left to right, so the chart reads as time passing.
  if (!reduceMotion.matches && row.animate) {
    row.animate(
      [{ clipPath: "inset(-40px 100% -40px -40px)" }, { clipPath: "inset(-40px -40px -40px -40px)" }],
      { duration: 1100, delay: 250, easing: "cubic-bezier(0.77, 0, 0.175, 1)", fill: "backwards" }
    );
  }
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

drawHero();
document.querySelectorAll(".strip").forEach(drawStrip);
