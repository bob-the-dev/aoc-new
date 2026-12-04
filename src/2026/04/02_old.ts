import { parse } from "./01.ts";

export const solution = (input: string) => {
  const data = [parse(input).join("")];

  let total = 0;
  for (const line of data) {
    const barcode = line;

    let match = false;
    let len = 1;

    // if at any point each character in each chunck is the same, stop the internal for loop and stop the while loop and return the len value.
    while (!match && len <= barcode.length) {
      console.log("Current length:", len);

      let chunks =
        barcode.match(new RegExp(`.{1,${len}}`, "g")) || ([""] as string[]);
      // fills the remainder of a chunk with the end of chunk 0 if it is shorter than the first chunk
      if (chunks[chunks.length - 1].length !== chunks[0].length) {
        chunks[chunks.length - 1] =
          chunks[chunks.length - 1] +
          chunks[0].slice(chunks[chunks.length - 1].length);
      }

      console.log("Chunks before replacement:", chunks);

      chunks = [...chunks].map((c) =>
        c
          .split("")
          .map((ch, p) => {
            if (ch === "?") {
              const newChar =
                chunks.find((_c) => _c.charAt(p) !== "?")?.charAt(p) || ch;
              return newChar;
            }
            return ch;
          })
          .join(""),
      );

      console.log({ chunks });

      /**
       * better solution would be to chop the barcode into chunks
       * then for each position in the chunk find the first occuring non-? character
       * and check if all other chunks have the same character or "?" at that position
       * if all are ? on that position then it is still compliant
       */

      let allComply = true;

      for (let i = 0; i < len; i++) {
        if (
          !chunks.every(
            (c) =>
              c.charAt(i) === "?" ||
              chunks[0].charAt(i) === "?" ||
              c.charAt(i) === chunks[0].charAt(i),
          )
        ) {
          console.log("chunk mismatch", chunks[0]);
          allComply = false;
          break;
        }
      }
      if (allComply) {
        console.log("All chunks comply with current length:", len, chunks[0]);
        match = true;
      } else {
        len++;
      }
    }

    total += len;
  }
  return total;
};
