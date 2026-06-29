export const splitAtSentence = (text: string, n: number): [string, string] => {
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
  const segments = Array.from(segmenter.segment(text));
  if (segments.length <= n) {
    return [text, ""];
  }
  const first = segments.slice(0, n).map((s) => s.segment).join("").trim();
  const rest = segments.slice(n).map((s) => s.segment).join("").trim();
  return [first, rest];
};
