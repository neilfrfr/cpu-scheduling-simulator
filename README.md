# CPU Scheduling Simulator (COSC80)

A web-based simulator for FCFS, SJF (non-preemptive), Priority (non-preemptive) and Round Robin.

## How to run
Open `index.html` in any browser for the landing page, or `simulator.html` to go straight to the simulator. No install or server needed. (Fonts load from Google Fonts when online; without internet the pages fall back to system fonts.)

## Folders
- `index.html`: landing page (project intro, the four algorithms, rules, formulas)
- `simulator.html`: the simulator
- `css/style.css`: shared theme and simulator styles
- `css/landing.css`: landing page styles
- `js/data.js`: sample processes and process colors (shared by both pages)
- `js/scheduler.js`: the four scheduling algorithms and the CT/TAT/WT calculations (no UI code)
- `js/app.js`: input table, validation, Gantt chart and results display
- `js/landing.js`: draws the landing page charts with the real scheduler
- `js/transitions.js`: fade between the landing page and the simulator
- `tests/`: test datasets and expected answers

## Rules implemented
- Ties in FCFS, SJF and Priority: earlier arrival time, then lower process ID.
- Priority 1 is the highest priority.
- Round Robin: processes arriving during a quantum, or exactly when it ends, join the ready queue before the preempted process is requeued.
- Idle CPU time is shown as an "Idle" block in the Gantt chart.
- TAT = CT − AT, WT = TAT − BT. Averages are shown to two decimal places in ms.
