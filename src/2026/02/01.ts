import { lines } from "../../helpers/index.ts";

export const parse = (input: string) => lines(input);

export const distanceMap = new Map<string, number>();

export const getDistance = (from: string, to: string) => {
  if (distanceMap.has([from, to].toString())) {
    console.log("cache hit", from, to);
    return distanceMap.get([from, to].toString())!;
  }
  let testString = "roygbvroygbv";
  let one = testString.indexOf(from);
  let two = testString.indexOf(to);

  let dist = (6 + two - one) % 6;
  if (dist === 0) {
    dist = 6;
  }
  distanceMap.set([from, to].toString(), dist);
  console.log("cache miss", from, to, one, two, dist);
  return dist;
};

export const travelWithProgram = (programInput: string) => {
  let program = programInput;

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

  console.log(travelWithProgram("roygbv"));
  console.log(travelWithProgram("vbgyor"));
  console.log(travelWithProgram("vvvvvv"));

  return traveled;
};
