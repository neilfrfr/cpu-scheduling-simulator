/*
 * scheduler.js
 * Pure scheduling logic. No HTML here, so it can be tested on its own.
 *
 * A process looks like: { id: "P1", num: 1, at: 0, bt: 15, priority: 3 }
 * Every algorithm returns:
 *   {
 *     segments: [ { id: "P1" or "Idle", start, end } ... ],   // the Gantt chart
 *     results:  [ { id, at, bt, priority, ct, tat, wt } ... ], // per process, in P1..Pn order
 *     summary:  { twt, awt, ttat, atat }
 *   }
 * All times are whole milliseconds.
 */

// Tie-breaker used by FCFS, SJF and Priority: earlier arrival first, then lower process number.
function byArrivalThenId(a, b) {
  if (a.at !== b.at) return a.at - b.at;
  return a.num - b.num;
}

// Adds a segment to the Gantt chart.
function addSegment(segments, id, start, end) {
  segments.push({ id: id, start: start, end: end });
}

// Builds the results table and summary from the completion time of each process.
function buildResults(processes, completion) {
  const results = processes
    .slice()
    .sort(function (a, b) { return a.num - b.num; })
    .map(function (p) {
      const ct = completion[p.id];
      const tat = ct - p.at;   // Turnaround Time = CT - AT
      const wt = tat - p.bt;   // Waiting Time    = TAT - BT
      return { id: p.id, at: p.at, bt: p.bt, priority: p.priority, ct: ct, tat: tat, wt: wt };
    });

  let twt = 0;
  let ttat = 0;
  results.forEach(function (r) {
    twt += r.wt;
    ttat += r.tat;
  });
  const n = results.length;
  return {
    results: results,
    summary: { twt: twt, awt: twt / n, ttat: ttat, atat: ttat / n }
  };
}

/*
 * Shared engine for the three NON-preemptive algorithms.
 * At each step: look at the processes that have arrived and are not finished,
 * pick one with `compare`, and run it until it finishes.
 * If nothing has arrived yet, the CPU is idle until the next arrival.
 */
function runNonPreemptive(processes, compare) {
  const pending = processes.slice();
  const segments = [];
  const completion = {};
  let time = 0;

  while (pending.length > 0) {
    const ready = pending.filter(function (p) { return p.at <= time; });

    if (ready.length === 0) {
      // CPU idle: jump to the earliest next arrival.
      const nextArrival = Math.min.apply(null, pending.map(function (p) { return p.at; }));
      addSegment(segments, "Idle", time, nextArrival);
      time = nextArrival;
      continue;
    }

    ready.sort(compare);
    const chosen = ready[0];

    addSegment(segments, chosen.id, time, time + chosen.bt);
    time += chosen.bt;
    completion[chosen.id] = time;

    pending.splice(pending.indexOf(chosen), 1);
  }

  const built = buildResults(processes, completion);
  return { segments: segments, results: built.results, summary: built.summary };
}

// FCFS: earliest arrival first (ties: lower process number).
function fcfs(processes) {
  return runNonPreemptive(processes, byArrivalThenId);
}

// SJF (non-preemptive): shortest burst time first (ties: earlier arrival, then lower process number).
function sjf(processes) {
  return runNonPreemptive(processes, function (a, b) {
    if (a.bt !== b.bt) return a.bt - b.bt;
    return byArrivalThenId(a, b);
  });
}

// Priority (non-preemptive): priority 1 is highest, so the smallest number goes first
// (ties: earlier arrival, then lower process number).
function priority(processes) {
  return runNonPreemptive(processes, function (a, b) {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return byArrivalThenId(a, b);
  });
}

/*
 * Round Robin (preemptive) with time quantum `tq`.
 * - The ready queue is first-in, first-out.
 * - A process runs for at most `tq` ms, then goes to the back of the queue if unfinished.
 * - Processes that arrived during the quantum, or exactly when it ends, join the queue
 *   BEFORE the process whose quantum just expired is put back.
 */
function roundRobin(processes, tq) {
  const byArrival = processes.slice().sort(byArrivalThenId);
  const remaining = {};
  byArrival.forEach(function (p) { remaining[p.id] = p.bt; });

  const segments = [];
  const completion = {};
  const queue = [];
  let next = 0;      // index of the next process in byArrival that has not joined the queue yet
  let time = 0;

  // Moves every process that has arrived by time `t` into the queue, in arrival order.
  function admitArrivals(t) {
    while (next < byArrival.length && byArrival[next].at <= t) {
      queue.push(byArrival[next]);
      next++;
    }
  }

  admitArrivals(time);

  while (queue.length > 0 || next < byArrival.length) {
    if (queue.length === 0) {
      // CPU idle until the next process arrives.
      const nextArrival = byArrival[next].at;
      addSegment(segments, "Idle", time, nextArrival);
      time = nextArrival;
      admitArrivals(time);
      continue;
    }

    const current = queue.shift();
    const runFor = Math.min(tq, remaining[current.id]);

    addSegment(segments, current.id, time, time + runFor);
    time += runFor;
    remaining[current.id] -= runFor;

    // New arrivals (including ones arriving exactly now) join first...
    admitArrivals(time);

    // ...then the current process is requeued if it still has work left.
    if (remaining[current.id] > 0) {
      queue.push(current);
    } else {
      completion[current.id] = time;
    }
  }

  const built = buildResults(processes, completion);
  return { segments: segments, results: built.results, summary: built.summary };
}

// Runs the algorithm chosen by name.
function simulate(algorithm, processes, tq) {
  switch (algorithm) {
    case "fcfs": return fcfs(processes);
    case "sjf": return sjf(processes);
    case "priority": return priority(processes);
    case "rr": return roundRobin(processes, tq);
    default: throw new Error("Unknown algorithm: " + algorithm);
  }
}

// Lets Node.js load this file for the automated tests. Browsers ignore this.
if (typeof module !== "undefined" && module.exports) {
  module.exports = { fcfs: fcfs, sjf: sjf, priority: priority, roundRobin: roundRobin, simulate: simulate };
}
