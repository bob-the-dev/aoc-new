import { lines } from "../../helpers/index.ts";
import { isTest } from "../../helpers/checkIsTest.ts";

export const parse = (input: string) => lines(input);

export const solution = (input: string) => {
  const data = parse(input);

  let positions = data.map((line) => {
    return {
      n: Number(line.split("-")[0]),
      connections: line.split("-")[1].split(",").map(Number),
    };
  });

  // we need to find out how many of the current position have

  positions.forEach((pos) => {
    pos.connections.forEach((conn) => {
      if (!positions.find((p) => p.n === conn)) {
        return positions.push({ n: conn, connections: [pos.n] });
      }
      positions
        .find((p) => p.n === conn && !p.connections.includes(pos.n))
        ?.connections.push(pos.n);
    });
  });

  //

  const targetId = isTest ? 7 : 2026;

  const getGivenCoordinates = (n: number) => {
    if (n === 1) {
      return isTest ? { x: 11, y: 20 } : { x: 47, y: 30 };
    }
    if (n === 2) {
      return isTest ? { x: 10, y: 22 } : { x: 29, y: 59 };
    }
    if (n === 3) {
      return isTest ? { x: 12, y: 20 } : { x: 56, y: 35 };
    }
    return undefined;
  };

  positions = positions.map((p) => {
    return { ...p, coordinate: getGivenCoordinates(p.n) };
  });

  let iterations = 0;

  while (positions.length > 1) {
    let newPositions = [] as { n: number; connections: number[] }[];

    positions.forEach((p) => {
      const check =
        p.connections.length === 4 &&
        p.connections.every((c) => positions.find((pos) => pos.n === c));
      if (!check) {
        console.log(
          `Position ${p.n} failed check, could not find all connections, ${p.connections}`,
        );
      }

      if (check) {
        newPositions.push(p);
      }
    });

    iterations++;

    positions = [...newPositions];
  }

  return positions[0].n;
};
