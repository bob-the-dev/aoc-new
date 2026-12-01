import { parse } from "./01.ts";

export const solution = (input: string) => {
  const data = parse(input);
  let reduced = data.reduce((acc, curr) => {
    if (acc[Number(curr)]) {
      acc[Number(curr)]++;
    } else {
      acc[Number(curr)] = 1;
    }
    return acc;
  }, [] as number[]);

  let total = 1;
  let highestIndex = 0;

  for (let i = 0; i < 3; i++) {
    highestIndex = reduced.indexOf(Math.min(...reduced.filter((n) => n !== 0)));
    total *= highestIndex;
    reduced[highestIndex] = 0;
  }

  return total;
};
