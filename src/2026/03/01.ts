import { lines } from "../../helpers/index.ts";

export const parse = (input: string) => lines(input);

export const solution = (input: string) => {
  const data = parse(input);

  const grid = data.map((line) => line.split(""));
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

      const findBottomLeftOptions = () => {
        let options = [];
        let n = y + 1;
        while (n < grid.length) {
          if (grid[n][x] === "#") {
            options.push([n, x]);
          }
          n++;
        }
        return options;
      };

      const bottomLeftOptions = findBottomLeftOptions();
      if (bottomLeftOptions.length === 0) {
        continue;
      }

      const findTopRightOptions = () => {
        let options = [];
        let n = x + 1;
        while (n < grid[y].length) {
          if (grid[y][n] === "#") {
            options.push([y, n]);
          }
          n++;
        }
        return options;
      };

      const topRightOptions = findTopRightOptions();
      if (topRightOptions.length === 0) {
        continue;
      }

      const findDiagonals = () => {
        let nDiagonals = 0;
        if (bottomLeftOptions.length === 0 || topRightOptions.length === 0) {
          return 0;
        }
        for (const [by, bx] of bottomLeftOptions) {
          for (const [ty, tx] of topRightOptions) {
            if (grid[by][tx] === "#" && by - y === tx - x) {
              let drawGrid = (".".repeat(grid[y].length) + "\n")
                .repeat(grid.length)
                .split("\n")
                .map((line) => line.split(""));

              drawGrid[by][tx] = "#";
              drawGrid[y][x] = "#";
              drawGrid[by][bx] = "#";
              drawGrid[ty][tx] = "#";

              console.log(drawGrid.map((line) => line.join("")).join("\n"));
              nDiagonals++;
            }
          }
        }
        return nDiagonals;
      };
      totalSquares += findDiagonals();
    }
  }

  console.log(totalSquares);

  return totalSquares;
};
