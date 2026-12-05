const multiply = (input: string, previous: string) => {
  if (previous === "0") {
    return previous;
  }
  const instruction = input.replace(/\[|\]/g, "").replace("*", "");

  return (Number(previous) * Number(instruction)).toString();
};
const divide = (input: string, previous: string) => {
  if (previous === "0") {
    return previous;
  }
  const instruction = input.replace(/\[|\]/g, "").replace("/", "");

  return (Number(previous) / Number(instruction)).toString();
};
const append = (input: string, previous: string) => {
  const instruction = input.replace(/\[|\]/g, "");
  if (previous === "0") {
    return instruction;
  }

  return previous + instruction;
};
const removeLast = (previous: string) => {
  if (previous === "0") {
    return previous;
  }
  if (previous.length === 1) {
    return "0";
  }
  return previous.slice(0, previous.length - 1);
};
const replaceBy = (input: string, previous: string) => {
  const [from, to] = input.replace(/\[|\]/g, "").split("->");
  return previous.replaceAll(from, to);
};

const makeOctonary = (previous: string) => {
  if (previous === "0") {
    return previous;
  }
  return Number(previous).toString(8);
};

export const applyOperation = (inputOption: string, previous: string) => {
  let outcome = "";
  if (inputOption.startsWith("[*")) {
    outcome = multiply(inputOption, previous);
  } else if (inputOption.startsWith("[/")) {
    outcome = divide(inputOption, previous);
  } else if (inputOption === "[bksp]") {
    outcome = removeLast(previous);
  } else if (inputOption === "[oct]") {
    outcome = makeOctonary(previous);
  }
  // if the input is [0-9 -> 0-9] (bracket, number, arrow, number, bracket), we will replace the first number with the second number in the previous string
  else if (inputOption.includes("->")) {
    outcome = replaceBy(inputOption, previous);
  } else {
    outcome = append(inputOption, previous);
  }
  // console.log(previous || "empty", inputOption, "OUT", outcome);
  return Math.floor(Number(outcome));
};

export const gateCheck = (
  inputArray: string[],
  current: string,
  previousValue: string,
) => {
  if (
    inputArray.length === 0 &&
    (current === "[bksp]" ||
      current === "[oct]" ||
      current.startsWith("[*") ||
      current.startsWith("[/"))
  ) {
    return false;
  }

  if (current.startsWith("[/") && previousValue === "0") {
    return false;
  }

  if (current.includes("->") && !previousValue.includes(current.charAt(1))) {
    return false;
  }

  if (
    inputArray[inputArray.length - 1]?.match(/\[0-9\]/) &&
    current === "[bksp]"
  ) {
    return false;
  }
  return true;
};
