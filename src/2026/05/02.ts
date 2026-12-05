import { parse } from "./01.ts";
import { applyOperation, gateCheck } from "./helpers.ts";

const previousMap = new Map<string, string>();

export const solution = (input: string) => {
  const data = parse(input);
  let sum = 0;
  let outcomes = [0];
  const inputsOptions = data[0]
    .matchAll(/\[(.*?)\]/g)
    .toArray()
    .map((match) => `[${match[1]}]`);

  console.log({ inputsOptions });

  const recurse = (previousInstructions: string[]) => {
    if (previousInstructions.length === 2) {
      console.log({ previousInstructions });
      return;
    }
    for (let i = 0; i < inputsOptions.length; i++) {
      const current = inputsOptions[i];
      console.log({ current }, { inputsOptions });
      const prevValue = previousMap.get(previousInstructions.join(" ")) || "";
      if (!gateCheck(previousInstructions, current, prevValue)) {
        continue;
      }

      const result = Math.floor(Number(applyOperation(current, prevValue)));

      console.log({ result, current, prevValue });
      if (result.toString().length > 4) {
        continue;
      }

      if (!outcomes.includes(Math.floor(Number(result)))) {
        outcomes.push(result);
      }

      previousMap.set(
        `${previousInstructions.join(" ")} ${current}`,
        result.toString(),
      );

      recurse([...previousInstructions, current]);
    }
  };

  for (const firstOption of inputsOptions) {
    if (!gateCheck([], firstOption, "0")) {
      continue;
    }
    const result = Math.floor(Number(applyOperation(firstOption, "0")));

    if (!outcomes.includes(Math.floor(Number(result)))) {
      outcomes.push(result);
    }

    recurse([firstOption]);
  }

  outcomes.sort((a, b) => a - b);
  sum = outcomes.reduce((acc, curr) => acc + curr, 0);
  return `${sum}\n${outcomes.join(", ")}`;
};
