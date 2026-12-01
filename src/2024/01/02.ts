// Migrated from the previous advent-of-code repo. `file` receives the raw input text
// (rawInput keeps it unmodified, exactly as the old runner read it).
export const rawInput = true;

import { log } from "../../helpers/index.ts";
import * as prior from "./01.ts";

export const solution = async (file: string) => {
  const input = prior.getInput(file);

  const left = [] as number[];
  const right = [] as number[];

  input.forEach((line) => {
    const [l, r] = line.split("   ");
    left.push(Number(l));
    right.push(Number(r));
  });

  let total = 0;

  left.forEach((num) => {
    total += num * right.filter((i) => i === num).length;
  });

  return total;
};
