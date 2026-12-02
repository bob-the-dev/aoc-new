import { parse } from "./01.ts";

const orderColorsByDistance = (input: string) => {
  let orderedColors = "rvbgyo";
  return input
    .split("")
    .sort((a, b) => {
      const aIndex = orderedColors.indexOf(a);
      const bIndex = orderedColors.indexOf(b);

      return aIndex - bIndex;
    })
    .join("");
};

const distanceMap = new Map<[string, string], number>();

const getDistance = (from: string, to: string) => {
  if (distanceMap.has([from, to])) {
    console.log("cache hit", from, to);
    return distanceMap.get([from, to])!;
  }
  let testString = "roygbvroygbv";
  let one = testString.indexOf(from);
  let two = testString.indexOf(to);

  let dist = (6 + two - one) % 6;
  if (dist === 0) {
    dist = 6;
  }
  distanceMap.set([from, to], dist);
  console.log("cache miss", from, to, one, two, dist);
  return dist;
};

const travelWithProgram = (programInput: string) => {
  let program = orderColorsByDistance(programInput);

  console.log("program", program);

  const steps = program.split("");

  let traveled = 0;

  let prevColor = "r";

  while (steps.length > 0) {
    let currentColor = steps.shift();
    traveled += getDistance(prevColor, currentColor!);
    prevColor = currentColor!;
  }
  return traveled;
};

export const solution = (input: string) => {
  const data = parse(input);

  let traveled = 0;
  traveled = travelWithProgram(data[0]);

  console.log(travelWithProgram("vrvbvg"));
  console.log(travelWithProgram("groovyyoyo"));
  console.log(travelWithProgram("roygbvroygbvroygbv"));

  return traveled;
};
