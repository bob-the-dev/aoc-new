import { parse } from './01.ts';

export const solution = (input: string) => {
  const data = parse(input);
  return data.length;
};
