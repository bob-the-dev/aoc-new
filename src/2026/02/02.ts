import { parse } from "./01.ts";

const orderColorsByDistance = (input: string) => {
  let orderedColors = "rvbgyo";
  return input
    .split("")
    .sort((a, b) => {
      const aIndex = orderedColors.indexOf(a);
      const bIndex = orderedColors.indexOf(b);

      return aIndex - bIndex;
    })
    .join("");
};

const travelWithProgram = (programInput: string) => {
  let colorString = "roygbv";
  let program = orderColorsByDistance(programInput);

  console.log("program", program);
  const steps = program.split("");
  let traveled = 0;

  let prevColor = "r";

  while (steps.length > 0) {
    let currentColor = steps.shift();

    if (currentColor === prevColor) {
      traveled += colorString.length;
      continue;
    }

    const nextPosition = colorString.indexOf(currentColor!);
    traveled += nextPosition;

    const newColorString =
      colorString.slice(nextPosition) + colorString.slice(0, nextPosition);

    colorString = newColorString;
    prevColor = currentColor!;
  }
  return traveled;
};

export const solution = (input: string) => {
  const data = parse(input);

  let traveled = 0;
  traveled = travelWithProgram(data[0]);

  // console.log(travelWithProgram("vrvbvg"));
  // console.log(travelWithProgram("groovyyoyo"));
  // console.log(travelWithProgram("roygbvroygbvroygbv"));

  return traveled;
};
