import { isQuiet } from "../../helpers/quiet.ts";
import { recordGrid, recordSquare } from "../../helpers/squares.ts";
import { parse } from "./01.ts";

export const solution = (input: string) => {
  const data = parse(input);
  recordGrid(data);

  const grid = data.map((line) => line.split(""));
  let drawGrid: string[][] = [];

  console.log(grid.map((line) => line.join("")).join("\n"));

  console.log("\nStarting to check grid for squares\n");
  let totalSquares = 0;
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      if (grid[y][x] !== "#") {
        continue;
      }

      if (y === grid.length - 1) {
        continue;
      }
      if (x === grid[y].length - 1) {
        continue;
      }

      // console.log(`Checking grid position (${y}, ${x})`);

      const findTopRightCornerOptions = () => {
        let options = [];
        let n = x + 1;
        while (n < grid[y].length) {
          for (let m = y; m < grid.length; m++) {
            if (grid[m][n] === "#") {
              options.push([m, n]);
            }
          }
          n++;
        }
        return options;
      };
      const options = findTopRightCornerOptions();
      if (options.length === 0) {
        continue;
      }
      // note, n is the row (y-coordinate) and m is the column (x-coordinate)
      options.forEach(([n, m]) => {
        console.log(
          `Checking top right corner option (${n}, ${m}), for base (${y}, ${x})`,
        );
        if (!isQuiet()) {
          drawGrid = (".".repeat(grid[y].length) + "\n")
            .repeat(grid.length)
            .split("\n")
            .map((line) => line.split(""));

          drawGrid[y][x] = "#";
          drawGrid[n][m] = "#";
          console.log(drawGrid.map((line) => line.join("")).join("\n"));
        }

        const dY = n - y;
        const dX = m - x;

        // console.log(`dY: ${dY}, dX: ${dX}`);

        const cBL = [y + dX, x - dY];

        if (cBL[0] >= 0 && cBL[1] >= 0 && grid[cBL[0]]?.[cBL[1]] === "#") {
          if (!isQuiet()) {
            console.log(`Probably next corner BL at (${cBL[0]}, ${cBL[1]})`);
            drawGrid[cBL[0]][cBL[1]] = "#";
            console.log(drawGrid.map((line) => line.join("")).join("\n"));
          }

          const cBR = [n + dX, m - dY];
          console.log(`Probably next corner BR at (${cBR[0]}, ${cBR[1]})`);
          if (cBR[0] >= 0 && cBR[1] >= 0 && grid[cBR[0]]?.[cBR[1]] === "#") {
            if (!isQuiet()) {
              drawGrid[cBR[0]][cBR[1]] = "#";
            }

            totalSquares++;
            recordSquare([
              { x, y },
              { x: m, y: n },
              { x: cBR[1], y: cBR[0] },
              { x: cBL[1], y: cBL[0] },
            ]);
            console.log(drawGrid.map((line) => line.join("")).join("\n"));
          }
        }
      });
    }
  }

  console.log(totalSquares);

  return totalSquares;
};
