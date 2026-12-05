import { lines } from "../../helpers/index.ts";
import { applyOperation, gateCheck } from "./helpers.ts";

export const parse = (input: string) => lines(input);

// instead of a hardcoded nested for loop of 3 deep, we'd want this to be a recursive function that stops whenever the calculated value after an operation exceeds 4 digits (before rounding down)

const previousMap = new Map<string, string>();

export const solution = (input: string) => {
  const data = parse(input);
  let sum = 0;
  let outcomes = [0];
  const inputsOptions = data[0]
    .matchAll(/\[(.*?)\]/g)
    .toArray()
    .map((match) => `[${match[1]}]`);

  for (const p1 of inputsOptions) {
    if (!gateCheck([], p1, "0")) {
      continue;
    }
    const result = Math.floor(Number(applyOperation(p1, "0")));

    if (!outcomes.includes(Math.floor(Number(result)))) {
      outcomes.push(result);
      console.log(p1, result.toString());
    }
    previousMap.set(p1, result.toString());

    for (const p2 of inputsOptions) {
      const prevValue = previousMap.get(p1) || "";
      if (!gateCheck([p1], p2, prevValue)) {
        continue;
      }
      const result = Math.floor(Number(applyOperation(p2, prevValue)));

      if (!outcomes.includes(Math.floor(Number(result)))) {
        outcomes.push(result);
        console.log(p1, p2, result.toString());
      }

      previousMap.set(`${p1} ${p2}`, result.toString());

      for (const p3 of inputsOptions) {
        const prevValue = previousMap.get(`${p1} ${p2}`) || "";
        if (!gateCheck([p1, p2], p3, prevValue)) {
          continue;
        }

        const result = Math.floor(Number(applyOperation(p3, prevValue)));

        if (!outcomes.includes(Math.floor(Number(result)))) {
          outcomes.push(result);
          console.log(p1, p2, p3, result.toString());
        }

        previousMap.set(`${p1} ${p2} ${p3}`, result.toString());
      }
    }
  }

  outcomes.sort((a, b) => a - b);
  sum = outcomes.reduce((acc, curr) => acc + curr, 0);
  return `${sum}\n${outcomes.join(", ")}`;
};
