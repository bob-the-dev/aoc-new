import { lines } from "../../helpers/index.ts";

export const parse = (input: string) => lines(input);

export const solution = (input: string) => {
  const data = parse(input);

  const knownLocations: {
    letter: string;
    position: { x: number; y: number };
  }[] = [];

  const calculateLocationBetween = (l: string): { x: number; y: number } => {
    const letter = l.split(" is ")[0];

    const [left, right] = l.split(" between ")[1].split(" and ");
    console.log("Calculating location between", left, "and", right);

    const leftPosition = getLocation(left);
    const rightPosition = getLocation(right);

    const position = {
      x: (leftPosition.x + rightPosition.x) / 2,
      y: (leftPosition.y + rightPosition.y) / 2,
    };
    knownLocations.push({ letter, position: position });
    return position;
  };

  const calculateLocationFrom = (l: string): { x: number; y: number } => {
    const letter = l.split(" is ")[0];
    const instructions = l.split(" is ")[1];

    const [x, y] = instructions.split(" from ")[0].split(",").map(Number);
    const fromLetter = instructions.split(" from ")[1];

    console.log("Calculating location from", { x, y }, "from", fromLetter);

    const fromPosition = getLocation(fromLetter);

    const position = {
      x: fromPosition.x + x,
      y: fromPosition.y + y,
    };

    knownLocations.push({ letter, position });
    return position;
  };

  const calculateLocationAt = (l: string): { x: number; y: number } => {
    const letter = l.split(" is ")[0];

    const [x, y] = l.split(" at ")[1].split(",").map(Number);
    const position = { x, y };

    knownLocations.push({ letter, position });
    return position;
  };

  const reverseCalculateBetween = (
    l: string,
    wanted: string,
  ): { x: number; y: number } => {
    const letter = l.split(" is ")[0];

    const [left, right] = l.split(" between ")[1].split(" and ");

    if (left === wanted) {
      const rightPosition = getLocation(right);
      const position = {
        x: 2 * rightPosition.x - getLocation(letter).x,
        y: 2 * rightPosition.y - getLocation(letter).y,
      };
      knownLocations.push({ letter, position });
      return position;
    }
    if (right === wanted) {
      const leftPosition = getLocation(left);
      const position = {
        x: 2 * leftPosition.x - getLocation(letter).x,
        y: 2 * leftPosition.y - getLocation(letter).y,
      };
      knownLocations.push({ letter, position });
      return position;
    }

    const leftPosition = getLocation(left);
    const rightPosition = getLocation(right);

    const position = {
      x: 2 * leftPosition.x - rightPosition.x,
      y: 2 * leftPosition.y - rightPosition.y,
    };
    knownLocations.push({ letter, position });
    return position;
  };

  const reverseCalculateFrom = (l: string): { x: number; y: number } => {
    const letter = l.split(" is ")[0];

    const [x, y] = l.split(" from ")[1].split(",").map(Number);

    const fromPosition = getLocation(letter);

    const position = {
      x: -fromPosition.x + x,
      y: -fromPosition.y + y,
    };

    knownLocations.push({ letter, position });
    return position;
  };

  const getLocation = (currentLocation: string): { x: number; y: number } => {
    let instructions = data.find(
      (line) => line.split(" ")[0] === currentLocation,
    );

    if (!instructions) {
      throw new Error(`No location found for ${currentLocation}`);
    }

    const letter = instructions.split(" ")[0];
    console.log("Looking for location of", letter);
    console.log(instructions);

    const foundLocation = knownLocations.find((l) => l.letter === letter);

    if (foundLocation) {
      console.log("Location already known for", letter, foundLocation.position);
      return foundLocation.position;
    }

    if (instructions.includes(" between ")) {
      return calculateLocationBetween(instructions);
    }
    if (instructions.includes(" from ")) {
      return calculateLocationFrom(instructions);
    }

    return calculateLocationAt(instructions);
  };

  const position = getLocation("QGF");

  return [position.x, position.y].join(",");
};
