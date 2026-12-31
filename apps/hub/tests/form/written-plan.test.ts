// What someone writes in the form of a Plan or an Idea, and what it turns into.
import { describe, expect, test } from "bun:test";
import { asWritten, readDate, readIdea, readPlan } from "../../src/written-plan";

const everything = {
  title: "Dinner",
  firstDay: "2027-03-14",
  lastDay: "2027-03-16",
  time: "20:30",
  place: "Barrio Italia",
  mapUrl: "https://maps.app.goo.gl/example",
  notes: "Book a table.",
};

/** A form as the browser sends it. */
function form(values: Record<string, string>, sharedWith: string[] = []) {
  const sent = new FormData();
  for (const [field, text] of Object.entries(values)) sent.append(field, text);
  for (const person of sharedWith) sent.append("sharedWith", person);
  return sent;
}

describe("what is written turns into", () => {
  test("a Plan, an Idea, which has no date, or only a date", () => {
    const { title, place, mapUrl, notes, firstDay, lastDay, time } = everything;
    expect(readPlan(form(everything)).read).toEqual(everything);
    expect(readIdea(form(everything)).read).toEqual({ title, place, mapUrl, notes });
    expect(readDate(form(everything)).read).toEqual({ firstDay, lastDay, time });
  });

  test("a Plan of one day with nothing else, if only a title and a day are written", () => {
    const blank = { lastDay: "", time: "", place: " ", mapUrl: "", notes: "\r\n" };
    expect(readPlan(form({ ...blank, title: " Dinner ", firstDay: "2027-03-14" })).read).toEqual({
      title: "Dinner",
      firstDay: "2027-03-14",
      lastDay: "2027-03-14",
      time: null,
      place: null,
      mapUrl: null,
      notes: null,
    });
  });
});

describe("what is refused, and why", () => {
  test.each([
    ["no title", { title: "  " }, "title"],
    ["no first day", { firstDay: "" }, "days"],
    ["no first day, but a last one", { firstDay: "", lastDay: "2027-03-14" }, "days"],
    ["a day that does not exist", { firstDay: "2027-02-30" }, "days"],
    ["a last day that is not one", { lastDay: "tomorrow" }, "days"],
    ["a year still being typed", { firstDay: "0202-03-14" }, "days"],
    ["a last day before the first one", { lastDay: "2027-03-13" }, "order"],
    ["an hour that does not exist", { time: "24:00" }, "time"],
    ["a time written in another way", { time: "8:30 pm" }, "time"],
    ["a map that would run something", { mapUrl: "javascript:alert(1)" }, "map"],
    ["a map that is not an address", { mapUrl: "Barrio Italia" }, "map"],
  ] as const)("%s", (_, change, problem) => {
    const { read, written } = readPlan(form({ ...everything, ...change }));
    expect(read).toBeUndefined();
    expect(written.problem).toBe(problem);
  });

  test("only by what is being written: an Idea has no date, and a date has nothing else", () => {
    expect(readIdea(form({ title: "Museum" })).written.problem).toBeUndefined();
    expect(readIdea(form({ title: "" })).written.problem).toBe("title");
    expect(readDate(form({ firstDay: "2027-03-14" })).written.problem).toBeUndefined();
    expect(readDate(form({ firstDay: "" })).written.problem).toBe("days");
  });

  test("without losing anything of what was written", () => {
    const refused = { ...everything, time: "late", mapUrl: "https://maps.app.goo.gl/ñ" };
    const { written } = readPlan(form(refused, ["7", "9"]));
    expect(written).toEqual({ values: refused, sharedWith: ["7", "9"], problem: "time" });
  });
});

describe("a text", () => {
  const map = "https://maps.app.goo.gl/";

  test.each([
    ["title", "a".repeat(120), "a".repeat(121)],
    ["place", "a".repeat(200), "a".repeat(201)],
    ["mapUrl", map.padEnd(2000, "a"), map.padEnd(2001, "a")],
    ["notes", "a".repeat(5000), "a".repeat(5001)],
  ])("can be as long as the form allows, and no longer: %s", (field, longest, tooLong) => {
    expect(readPlan(form({ ...everything, [field]: longest })).read).toEqual({ ...everything, [field]: longest });
    expect(readPlan(form({ ...everything, [field]: tooLong })).written.problem).toBe("length");
    expect(readIdea(form({ title: "Dinner", [field]: tooLong })).written.problem).toBe("length");
  });

  // The browser counts each one once, but sends it as two characters.
  test("has line breaks that count as one character", () => {
    expect(readIdea(form({ title: "Museum", notes: "a\r\n".repeat(2499) + "aa" })).read).toBeDefined();
    expect(readIdea(form({ title: "Museum", notes: "a\r\n".repeat(2500) + "a" })).written.problem).toBe("length");
  });

  test("is measured as it is stored, where a map can be longer than what was written", () => {
    expect(readIdea(form({ title: "Museum", mapUrl: `${map}ñ`.padEnd(2000, "a") })).written.problem).toBe("length");
  });
});

describe("the form shows", () => {
  const blank = { title: "", firstDay: "", lastDay: "", time: "", place: "", mapUrl: "", notes: "" };

  test("nothing, or only what is already known", () => {
    expect(asWritten()).toEqual({ values: blank, sharedWith: [] });
    expect(asWritten({ firstDay: "2027-03-14" }).values).toEqual({ ...blank, firstDay: "2027-03-14" });
  });

  test("no last day in a Plan of one day", () => {
    const { values } = asWritten({ ...everything, lastDay: everything.firstDay });
    expect(values).toEqual({ ...everything, lastDay: "" });
  });

  const nothingElse = { time: null, place: null, mapUrl: null, notes: null };
  test.each([
    ["with everything", everything],
    ["of one day", { ...everything, lastDay: everything.firstDay }],
    ["with only a title and its days", { ...everything, ...nothingElse }],
    ["with notes of several lines", { ...everything, notes: "Book a table.\r\nBring the jacket." }],
  ])("a Plan that stays the same if nothing changes: %s", (_, plan) => {
    expect(readPlan(form(asWritten(plan).values)).read).toEqual(plan);
  });

  test("an Idea that stays the same if nothing changes", () => {
    const idea = { title: "Museum", place: "Quinta Normal", mapUrl: null, notes: null };
    const { values } = asWritten({ ...idea, firstDay: null, lastDay: null, time: null });
    expect(values).toEqual({ ...blank, title: "Museum", place: "Quinta Normal" });
    expect(readIdea(form(values)).read).toEqual(idea);
  });
});
