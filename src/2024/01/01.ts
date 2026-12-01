// Migrated from the previous advent-of-code repo. `file` receives the raw input text
// (rawInput keeps it unmodified, exactly as the old runner read it).
export const rawInput = true;

export const getInput = (file: string) => {
  const fileContent = file;
  return fileContent.split("\n");
};

export const solution = async (file: string) => {
  const input = getInput(file);

  const left = [] as number[];
  const right = [] as number[];

  input.forEach((line) => {
    const [l, r] = line.split("   ");
    left.push(Number(l));
    right.push(Number(r));
  });

  left.sort();
  right.sort();

  let total = 0;
  left.forEach((num, index) => {
    total += Math.abs(num - right[index]);
  });

  return total;
};
