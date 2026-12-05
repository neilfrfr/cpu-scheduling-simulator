/*
 * data.js
 * Shared by the landing page and the simulator: the sample processes and the process colors.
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

// One color per process, picked to stay distinct on the dark background.
// The same color is used in the input table, the Gantt chart and the results.
const COLORS = ["#7c93f0", "#4fbf6b", "#f08a4b", "#c07ae0", "#ef6b6b", "#3fb8c9",
                "#f06292", "#a3cf4a", "#9a86f2", "#e0a94a", "#34c79b", "#5aa8f0"];

// "P3" -> the third color (wraps around after 12 processes).
function colorFor(id) {
  const num = Number(id.slice(1));
  return COLORS[(num - 1) % COLORS.length];
}

// Turns SAMPLE_DATA into the process list simulate() expects: P1, P2, ...
function sampleProcesses() {
  return SAMPLE_DATA.map(function (p, i) {
    return { id: "P" + (i + 1), num: i + 1, at: p.at, bt: p.bt, priority: p.priority };
  });
}
