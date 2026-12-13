import { parse } from "./01.ts";
import { isTest } from "../../helpers/checkIsTest.ts";

export const solution = (input: string) => {
  const data = parse(input);

  let positions = data.map((line) => {
    return {
      n: Number(line.split("-")[0]),
      connections: line.split("-")[1].split(",").map(Number),
      coordinate: undefined,
    };
  }) as {
    n: number;
    connections: number[];
    coordinate: { x: number; y: number } | undefined;
  }[];

  positions.forEach((pos) => {
    pos.connections.forEach((conn) => {
      if (!positions.find((p) => p.n === conn)) {
        return positions.push({
          n: conn,
          connections: [pos.n],
          coordinate: undefined,
        });
      }
      positions
        .find((p) => p.n === conn && !p.connections.includes(pos.n))
        ?.connections.push(pos.n);
    });
  });

  //

  const targetId = isTest ? 7 : 2026;

  console.log(positions.length);

  console.log(positions.filter((p) => p.connections.length === 2).length);
  console.log(positions.filter((p) => p.connections.length === 3).length);
  console.log(positions.filter((p) => p.connections.length === 4).length);

  const getGivenCoordinates = (n: number) => {
    const knownCoordinates = isTest
      ? [
          { x: 11, y: 20 },
          { x: 10, y: 22 },
          { x: 12, y: 20 },
        ]
      : [
          { x: 47, y: 30 },
          { x: 29, y: 59 },
          { x: 56, y: 35 },
        ];

    return knownCoordinates[n - 1];
  };

  positions = positions.map((p) => {
    return { ...p, coordinate: getGivenCoordinates(p.n) };
  });

  const lightOne = positions.find((p) => p.n === 1);
  const lightTwo = positions.find((p) => p.n === 2);
  const lightThree = positions.find((p) => p.n === 3);

  console.log(
    "Light One:",
    lightOne?.n,
    lightOne?.connections,
    lightOne?.coordinate,
  );
  console.log(
    "Light Two:",
    lightTwo?.n,
    lightTwo?.connections,
    lightTwo?.coordinate,
  );
  console.log(
    "Light Three:",
    lightThree?.n,
    lightThree?.connections,
    lightThree?.coordinate,
  );

  const targetLight = positions.find((p) => p.n === targetId);
  console.log(
    "Target Light:",
    targetLight?.n,
    targetLight?.connections,
    targetLight?.coordinate,
  );

  // could we extrapolate based on 3 given coordinates of linked lights, what coordinate our target light has?

  return targetLight?.coordinate;
};
