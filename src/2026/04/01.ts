import { lines } from "../../helpers/index.ts";

export const parse = (input: string) => lines(input);
export const solution = (input: string) => {
  const data = parse(input)[0];

  let len = 1;

  console.log("Starting with data:", data);

  while (len <= data.length) {
    let chunks =
      data.match(new RegExp(`.{1,${len}}`, "g")) || ([""] as string[]);
    if (chunks[chunks.length - 1].length !== chunks[0].length) {
      chunks[chunks.length - 1] =
        chunks[chunks.length - 1] +
        chunks[0].slice(chunks[chunks.length - 1].length);
    }
    console.log("Chunks for length", len, ":", chunks);
    let allComply = true;

    for (let position = 0; position < chunks[0].length; position++) {
      const firstNonQ =
        chunks.find((c) => c.charAt(position) !== "?")?.charAt(position) || "?";

      console.log(
        "First non-? character at position",
        position,
        ":",
        firstNonQ,
      );

      if (
        !chunks.every(
          (chunk) =>
            chunk.charAt(position) === "?" ||
            chunk.charAt(position) === firstNonQ ||
            chunk.charAt(position) === undefined,
        )
      ) {
        console.log("Chunk mismatch at position", position);
        allComply = false;
        break;
      }
    }
    if (allComply) {
      console.log("All chunks comply with current length:", len);
      break;
    }
    len++;
  }
  return len;
};
