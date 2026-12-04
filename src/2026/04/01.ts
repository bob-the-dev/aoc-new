import { lines } from "../../helpers/index.ts";

export const parse = (input: string) => lines(input);

export const solution = (input: string) => {
  const data = parse(input);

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

      chunks = [...chunks].map((c, i) =>
        c
          .split("")
          .map((ch, p) => {
            if (ch === "?") {
              let foundChunk = "";
              const newChar =
                chunks
                  .find((c, j) => {
                    const check = c.charAt(p) !== "?" && j > i;
                    if (check) {
                      foundChunk = c;
                      return check;
                    }
                    return check;
                  })
                  ?.charAt(p) || ch;

              console.log(
                "Replacing",
                ch,
                "in",
                c,
                "with",
                newChar,
                "in",
                foundChunk,
              );
              return newChar;
            }
            return ch;
          })
          .join(""),
      );

      console.log({ chunks });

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
