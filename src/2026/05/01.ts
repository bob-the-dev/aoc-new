import { lines } from "../../helpers/index.ts";
import { applyOperation, gateCheck } from "./helpers.ts";

export const parse = (input: string) => lines(input);

export const solution = (input: string) => {
  const data = parse(input);
  let outcomes = ["0"];
  const inputsOptions = data[0]
    .matchAll(/\[(.*?)\]/g)
    .toArray()
    .map((match) => `[${match[1]}]`);

  console.log({ inputsOptions });

  const recurse = (previousValue: string, depth: number) => {
    if (depth > 3) {
      return;
    }
    for (let i = 0; i < inputsOptions.length; i++) {
      const current = inputsOptions[i];
      const gateResult = gateCheck(current, previousValue);
      if (!gateResult) {
        continue;
      }
      const calculatedValue = Math.floor(
        Number(applyOperation(current, previousValue)),
      ).toString();

      if (!outcomes.includes(calculatedValue)) {
        outcomes.push(calculatedValue);
      }
      recurse(calculatedValue, depth + 1);
    }
  };
  recurse("0", 1);
  console.log(outcomes);

  return outcomes.reduce((acc, curr) => acc + Number(curr), 0);
};
