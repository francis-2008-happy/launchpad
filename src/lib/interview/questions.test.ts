import { QUESTION_COUNT, parseQuestions } from "./questions";

const skills = ["React", "TypeScript", "PostgreSQL"];

function reply(questions: unknown[]): string {
  return JSON.stringify({ questions });
}

const good = [
  { question: "How do you manage state in a large React app?", skill: "React" },
  { question: "When would you use a generic type in TypeScript?", skill: "TypeScript" },
  { question: "How would you speed up a slow PostgreSQL query?", skill: "PostgreSQL" },
  { question: "Tell me about a project you are proud of.", skill: null },
  { question: "How do you handle feedback on your code?", skill: null },
];

describe("parseQuestions", () => {
  it("reads a well-formed reply", () => {
    expect(parseQuestions(reply(good), skills)).toEqual(good);
  });

  it("accepts a bare list and JSON wrapped in a code fence", () => {
    expect(parseQuestions(JSON.stringify(good), skills)).toEqual(good);
    expect(parseQuestions("```json\n" + reply(good) + "\n```", skills)).toEqual(good);
  });

  it("uses the job's spelling of a skill and drops skills the job doesn't require", () => {
    const result = parseQuestions(
      reply([
        { question: "How do hooks work in react?", skill: "react" },
        { question: "How would you deploy this with Docker?", skill: "Docker" },
        { question: "Tell me about a hard bug you fixed.", skill: 42 },
      ]),
      skills,
    );
    expect(result?.map((q) => q.skill)).toEqual(["React", null, null]);
  });

  it("skips repeats, too-short, too-long, and malformed questions", () => {
    const result = parseQuestions(
      reply([
        ...good.slice(0, 3),
        { question: good[0].question.toUpperCase(), skill: "React" }, // repeat
        { question: "Why?", skill: null }, // too short
        { question: "x".repeat(401), skill: null }, // too long
        { skill: "React" }, // no question
        "just a string",
      ]),
      skills,
    );
    expect(result).toEqual(good.slice(0, 3));
  });

  it("tidies extra spaces and line breaks", () => {
    const result = parseQuestions(
      reply([...good.slice(0, 2), { question: "  Tell me about\n a  project.  ", skill: null }]),
      skills,
    );
    expect(result?.[2].question).toBe("Tell me about a project.");
  });

  it(`keeps at most ${QUESTION_COUNT} questions`, () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ question: `Practice question number ${i + 1}?`, skill: null }));
    expect(parseQuestions(reply(many), skills)).toHaveLength(QUESTION_COUNT);
  });

  it("returns null when the reply can't be used", () => {
    expect(parseQuestions("Sorry, I can't help with that.", skills)).toBeNull();
    expect(parseQuestions(JSON.stringify({ items: good }), skills)).toBeNull();
    expect(parseQuestions(reply(good.slice(0, 2)), skills)).toBeNull(); // too few
    expect(parseQuestions("", skills)).toBeNull();
  });
});
