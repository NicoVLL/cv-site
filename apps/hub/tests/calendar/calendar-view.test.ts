// The month and the day that stay behind every dialog, and the addresses that keep them.
import { describe, expect, test } from "bun:test";
import {
  calendarAddress,
  newIdeaAddress,
  newPlanAddress,
  planAddress,
  viewFrom,
  viewOf,
} from "../../src/calendar-view";

const today = "2098-04-20";

describe("what an address asks for", () => {
  test("a month and a day in it", () => {
    expect(viewFrom({ month: "2098-03", day: "2098-03-12" }, today)).toEqual({ month: "2098-03", day: "2098-03-12" });
  });

  // March 2098 starts on a Saturday, so its first week has the end of February.
  test("a day of the month before that shows in this one does not change the month", () => {
    expect(viewFrom({ month: "2098-03", day: "2098-02-28" }, today)).toEqual({ month: "2098-03", day: "2098-02-28" });
  });

  test("only a day, whose month is the one shown", () => {
    expect(viewFrom({ day: "2098-03-12" }, today)).toEqual({ month: "2098-03", day: "2098-03-12" });
  });

  test("nothing, which leads to the day given for that", () => {
    expect(viewFrom({}, today)).toEqual({ month: "2098-04", day: "2098-04-20" });
  });

  test("only a month, which selects the day given if it is of that month, or else the 1st", () => {
    expect(viewFrom({ month: "2098-04" }, today)).toEqual({ month: "2098-04", day: "2098-04-20" });
    expect(viewFrom({ month: "2098-03" }, today)).toEqual({ month: "2098-03", day: "2098-03-01" });
    // It shows in March, but whoever goes to March did not choose it.
    expect(viewFrom({ month: "2098-03" }, "2098-02-28")).toEqual({ month: "2098-03", day: "2098-03-01" });
  });

  test("a day that does not show in the month, which is ignored", () => {
    expect(viewFrom({ month: "2098-03", day: "2098-05-12" }, today)).toEqual({ month: "2098-03", day: "2098-03-01" });
  });

  test("anything else, which is ignored", () => {
    for (const nonsense of ["", "2098-13", "2098-02-30", "1/../members", ["2098-03", "2098-05"], null, 3]) {
      expect(viewFrom({ month: nonsense, day: nonsense }, today)).toEqual({ month: "2098-04", day: "2098-04-20" });
    }
  });
});

test("a day leads to its month", () => {
  expect(viewOf("2098-03-14")).toEqual({ month: "2098-03", day: "2098-03-14" });
});

describe("the addresses", () => {
  const view = { month: "2098-03", day: "2098-02-28" };

  test("lead to the calendar and to each dialog over it", () => {
    expect(calendarAddress(view)).toBe("/?month=2098-03&day=2098-02-28");
    expect(newPlanAddress(view)).toBe("/plans/new?month=2098-03&day=2098-02-28");
    expect(newIdeaAddress(view)).toBe("/ideas/new?month=2098-03&day=2098-02-28");
    expect(planAddress("7", view)).toBe("/plans/7?month=2098-03&day=2098-02-28");
    expect(planAddress("7", view, "delete")).toBe("/plans/7/delete?month=2098-03&day=2098-02-28");
  });

  test("ask for nothing without a view", () => {
    expect(calendarAddress()).toBe("/");
    expect(planAddress("7")).toBe("/plans/7");
  });

  test("keep the view, whatever the day it would lead to by itself", () => {
    for (const address of [calendarAddress(view), newPlanAddress(view), newIdeaAddress(view), planAddress("7", view, "edit")]) {
      const asked = Object.fromEntries(new URL(address, "https://hub.example").searchParams);
      expect(viewFrom(asked, today)).toEqual(view);
    }
  });

  test("do not let an id lead anywhere else", () => {
    expect(planAddress("../members?a=b")).toBe("/plans/..%2Fmembers%3Fa%3Db");
  });
});
