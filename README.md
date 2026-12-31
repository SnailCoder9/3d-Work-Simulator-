# 3d-Work-Simulator-
Simulator to help teach electric installations and other work as well as plan for projects

A learning tool set in an Algerian house. Electricity first, plumbing later.

**This is a simplified game model. Do not use it to plan or check real electrical work.**

## Run the tests
Needs Node.js 20 or newer. Nothing to install.

    npm test

## Files
- `src/solver.js`: computes the voltage at every point of the network
- `src/circuit.js`: devices, wires, breakers, the 30 mA differential, shocks
- `src/house.js`: version 1 room, plus one correct wiring of it
- `src/layout.js`: house size, walls and doors; moves games saved in the smaller house
- `electricity.js`: the 3D game
- `sw.js`, `update.js`: make the installed app pick up new versions at once
- `test/`: the behaviour we expect

## Assumptions to verify
- Earthing: neutral earthed at the supply, separate house earth rod (TT), rod at 20 ohms.
- Differential trips at 30 mA (real ones may trip from 15 mA).
- Ratings: 10 A lighting, 16 A sockets.
- Breaker timing is invented for gameplay: instant at 10 x rating, delayed above 1.13 x rating. Real overload trips can take far longer.
- Body resistance 1500 ohms. Loads are pure resistances.

## Not modelled yet
Wire cross-section and heating, loose screws, stripping, the utility's main breaker, the voltage tester as a required step.
