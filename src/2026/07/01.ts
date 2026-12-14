import { lines } from "../../helpers/index.ts";

export const parse = (input: string) => lines(input);

export const solution = (input: string) => {
  const data = parse(input);
  const knownLocations = data
    .filter((line) => line.includes("is at"))
    .map((l) => {
      const letter = l.split(" is at ")[0];
      const [x, y] = l.split(" is at ")[1].split(",");
      const position = { x, y };
      return { letter, position };
    });

  const letterInstructions = data.filter(
    (line) => line.includes("between") && !line.includes("SHOVEL"),
  );
  const shovelInstructions = data.find((line) => line.includes("SHOVEL"));

  letterInstructions
    .sort((a, b) => {
      const letterA = a.split(" ")[0];
      const letterB = b.split(" ")[0];
      return letterA.localeCompare(letterB);
    })

    .forEach((l) => {
      console.log(l);
      if (l.includes("from")) {
        const letter = l.split(" is ")[0];
        const instructions = l.split(" is ")[1];
        const [x, y] = instructions.split(" from ")[0].split(",");
        const fromLetter = instructions.split(" from ")[1];
        const position = knownLocations.find(
          (l) => l.letter === fromLetter,
        )?.position;
        if (!position?.x || !position?.y) {
          return;
        }
        position.x += Number(x);
        position.y += Number(y);
        knownLocations.push({ letter, position });
      }
    });

  console.log(knownLocations);
  console.log(letterInstructions);
  console.log(shovelInstructions);

  return [].join(",");
};
