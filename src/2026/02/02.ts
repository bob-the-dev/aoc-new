import { parse, travelWithProgram } from "./01.ts";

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

export const solution = (input: string) => {
  const data = parse(input);

  let traveled = 0;
  traveled = travelWithProgram(orderColorsByDistance(data[0]));
  console.log(traveled);
  console.log(travelWithProgram(orderColorsByDistance("vrvbvg")));
  console.log(travelWithProgram(orderColorsByDistance("groovyyoyo")));
  console.log(travelWithProgram(orderColorsByDistance("roygbvroygbvroygbv")));

  return traveled;
};
