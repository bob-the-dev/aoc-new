// Migrated from the previous advent-of-code repo. `file` receives the raw input text
// (rawInput keeps it unmodified, exactly as the old runner read it).
export const rawInput = true;

export const getInput = (file: string) => {
  const fileContent = file;
  return fileContent;
};

export const solution = async (file: string): Promise<string | number> => {
  const input = getInput(file);

  const hashNums = input.split(",").map((val) =>
    val
      .split("")
      .map((char) => char.charCodeAt(0))
      .reduce((tot, cur) => {
        return ((tot + cur) * 17) % 256;
      }, 0)
  );

  return hashNums.reduce((tot, cur) => tot + cur, 0);
};
