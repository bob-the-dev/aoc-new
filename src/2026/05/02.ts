import { parse } from "./01.ts";
import { applyOperation, gateCheck } from "./helpers.ts";

export const solution = (input: string) => {
  const data = parse(input);

  let outcomes = ["0"];
  const inputsOptions = data[0]
    .matchAll(/\[(.*?)\]/g)
    .toArray()
    .map((match) => `[${match[1]}]`);

  const recurse = (previousValue: string) => {
    for (let i = 0; i < inputsOptions.length; i++) {
      const current = inputsOptions[i];
      const gateResult = gateCheck(current, previousValue);
      if (!gateResult) {
        continue;
      }
      const calculatedValue = Math.floor(
        Number(applyOperation(current, previousValue)),
      ).toString();

      if (calculatedValue.length > 4) {
        continue;
      }

      console.log({ current, previousValue, calculatedValue });

      if (outcomes.includes(calculatedValue)) {
        continue;
      }
      outcomes.push(calculatedValue);
      recurse(calculatedValue);
    }
  };
  recurse("0");
  console.log(outcomes);

  return outcomes.reduce((acc, curr) => acc + Number(curr), 0);
};
