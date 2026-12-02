import { lines } from "../../helpers/index.ts";

export const parse = (input: string) => lines(input);

const travelWithProgram = (programInput: string) => {
  let colorString = "roygbv";
  let program = programInput;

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

  // console.log(travelWithProgram("roygbv"));
  // console.log(travelWithProgram("vbgyor"));
  // console.log(travelWithProgram("vvvvvv"));

  return traveled;
};
