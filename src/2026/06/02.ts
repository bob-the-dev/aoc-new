import { parse } from "./01.ts";
import { isTest } from "../../helpers/checkIsTest.ts";

type Coordinate = { x: number; y: number };

const buildAdjacency = (positions: { n: number; connections: number[] }[]) => {
  const adjacency = new Map<number, Set<number>>();
  const link = (a: number, b: number) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    adjacency.get(a)!.add(b);
  };
  positions.forEach((p) =>
    p.connections.forEach((c) => {
      link(p.n, c);
      link(c, p.n);
    }),
  );
  return adjacency;
};

const bfsDistances = (adjacency: Map<number, Set<number>>, source: number) => {
  const distances = new Map<number, number>([[source, 0]]);
  const queue = [source];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    for (const next of adjacency.get(current) ?? []) {
      if (!distances.has(next)) {
        distances.set(next, distances.get(current)! + 1);
        queue.push(next);
      }
    }
  }
  return distances;
};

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

  const knownMiddleId = isTest ? 6 : 1555;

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

  const centerLight = positions.find((p) => p.n === knownMiddleId);
  console.log(
    centerLight?.n,
    centerLight?.connections,
    centerLight?.coordinate,
  );

  const adjacency = buildAdjacency(positions);
  const side = Math.round(Math.sqrt(adjacency.size));
  const last = side - 1;
  const corners = [...adjacency.keys()].filter(
    (n) => adjacency.get(n)!.size === 2,
  );
  const cornerDistances = new Map(
    corners.map((c) => [c, bfsDistances(adjacency, c)] as const),
  );

  const frameFor = (origin: number, yEnd: number) => {
    const d0Map = cornerDistances.get(origin)!;
    const d2Map = cornerDistances.get(yEnd)!;
    return (n: number): Coordinate => {
      const d0 = d0Map.get(n)!;
      const d2 = d2Map.get(n)!;
      const y = (d0 - d2 + last) / 2;
      return { x: d0 - y, y };
    };
  };

  const givenLights = [1, 2, 3].map(
    (n) => getGivenCoordinates(n) as Coordinate,
  );

  const results = new Set<string>();
  for (const origin of corners) {
    for (const yEnd of corners) {
      if (yEnd === origin || cornerDistances.get(origin)!.get(yEnd) !== last) {
        continue;
      }
      const frame = frameFor(origin, yEnd);
      const framed = [1, 2, 3].map(frame);
      const matches = [1, 2].every(
        (i) =>
          givenLights[i].x - givenLights[0].x === framed[i].x - framed[0].x &&
          givenLights[i].y - givenLights[0].y === framed[i].y - framed[0].y,
      );
      if (!matches) continue;

      const target = frame(targetId);
      results.add(
        JSON.stringify({
          x: givenLights[0].x + target.x - framed[0].x,
          y: givenLights[0].y + target.y - framed[0].y,
        }),
      );
    }
  }

  if (results.size !== 1) {
    throw new Error(
      `Expected exactly one consistent frame, found ${results.size}`,
    );
  }
  const [result] = [...results].map((r) => JSON.parse(r) as Coordinate);
  return `${result.x},${result.y}`;
};
