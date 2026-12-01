// Migrated from the previous advent-of-code repo. `file` receives the raw input text
// (rawInput keeps it unmodified, exactly as the old runner read it).
export const rawInput = true;

export const getInput = (file: string) => {
  const fileContent = file;
  return fileContent.split("\n");
};

export const solution = async (file: string): Promise<string | number> => {
  const input = getInput(file);
  return "";
};
