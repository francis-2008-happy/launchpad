import { MAX_ANSWER_CHARS, MAX_POINTS, MIN_ANSWER_CHARS, checkAnswer, parseFeedback } from "./feedback";

describe("checkAnswer", () => {
  it("accepts an answer of a normal length and trims spaces", () => {
    expect(checkAnswer("  I would use React context for shared state.  ")).toEqual({
      answer: "I would use React context for shared state.",
    });
  });

  it("rejects answers that are missing, too short, or too long", () => {
    expect(checkAnswer(undefined)).toHaveProperty("error");
    expect(checkAnswer(42)).toHaveProperty("error");
    expect(checkAnswer("x".repeat(MIN_ANSWER_CHARS - 1))).toHaveProperty("error");
    expect(checkAnswer(" ".repeat(50))).toHaveProperty("error"); // only spaces
    expect(checkAnswer("x".repeat(MAX_ANSWER_CHARS + 1))).toHaveProperty("error");
  });

  it("accepts answers exactly at the limits", () => {
    expect(checkAnswer("x".repeat(MIN_ANSWER_CHARS))).not.toHaveProperty("error");
    expect(checkAnswer("x".repeat(MAX_ANSWER_CHARS))).not.toHaveProperty("error");
  });
});

describe("parseFeedback", () => {
  const good = {
    strengths: ["You gave a concrete example from a real project."],
    improvements: ["Explain why you chose that approach.", "Mention how you tested it."],
  };

  it("reads a well-formed reply", () => {
    expect(parseFeedback(JSON.stringify(good))).toEqual(good);
  });

  it("accepts JSON wrapped in a code fence", () => {
    expect(parseFeedback("```json\n" + JSON.stringify(good) + "\n```")).toEqual(good);
  });

  it("allows no strengths for a weak answer", () => {
    expect(parseFeedback(JSON.stringify({ strengths: [], improvements: good.improvements }))).toEqual({
      strengths: [],
      improvements: good.improvements,
    });
  });

  it("skips repeats, too-short, too-long, and non-text points, and tidies spaces", () => {
    const result = parseFeedback(
      JSON.stringify({
        strengths: ["  Clear   and\n direct.  ", "clear and direct.", "Ok", "x".repeat(301), 7, null],
        improvements: "not a list",
      }),
    );
    expect(result).toEqual({ strengths: ["Clear and direct."], improvements: [] });
  });

  it(`keeps at most ${MAX_POINTS} points in each list`, () => {
    const many = Array.from({ length: 6 }, (_, i) => `Improvement number ${i + 1}.`);
    expect(parseFeedback(JSON.stringify({ strengths: [], improvements: many }))?.improvements).toHaveLength(MAX_POINTS);
  });

  it("returns null when the reply can't be used", () => {
    expect(parseFeedback("Great answer!")).toBeNull();
    expect(parseFeedback("")).toBeNull();
    expect(parseFeedback(JSON.stringify([good]))).toBeNull();
    expect(parseFeedback(JSON.stringify({ strengths: [], improvements: [] }))).toBeNull();
  });
});
