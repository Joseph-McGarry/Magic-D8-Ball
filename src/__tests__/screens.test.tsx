import { act, fireEvent, screen } from "@testing-library/react-native";
import { Ionicons } from "@expo/vector-icons";

import { renderApp } from "../test/render";
import { useAppStore } from "../state/store";
import { SEED_IDEAS } from "../data/seedIdeas";
import { CATEGORIES, CATEGORY_ICONS } from "../data/categories";
import { ACHIEVEMENTS } from "../data/achievements";
import { TAB_ICONS } from "../navigation/TabBar";
import { splitPlans } from "../screens/PlansScreen";
import type { Plan } from "../state/types";

const store = () => useAppStore.getState();
const wait = (ms = 400) => act(async () => void jest.advanceTimersByTime(ms));

async function openTab(name: "Plans" | "Ideas" | "Settings") {
  await fireEvent.press(screen.getByTestId(`tab-${name}`));
  await wait();
}

beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true });
  store().resetAll();
});
afterEach(() => jest.useRealTimers());

describe("Idea pool", () => {
  it("shows the pool size and updates it when a category is switched off", async () => {
    await renderApp();
    await openTab("Ideas");
    expect(screen.getByTestId("pool-count")).toHaveTextContent(String(SEED_IDEAS.length));

    const romantic = SEED_IDEAS.filter((i) => i.category === "Romantic").length;
    await fireEvent.press(screen.getByRole("checkbox", { name: "Romantic" }));
    expect(screen.getByTestId("pool-count")).toHaveTextContent(String(SEED_IDEAS.length - romantic));
  });

  it("clears and restores every category", async () => {
    await renderApp();
    await openTab("Ideas");
    await fireEvent.press(screen.getByText("Clear all"));
    expect(screen.getByTestId("pool-count")).toHaveTextContent("0");
    await fireEvent.press(screen.getByText("Select all"));
    expect(screen.getByTestId("pool-count")).toHaveTextContent(String(SEED_IDEAS.length));
  });

  it("adds and deletes a custom idea", async () => {
    await renderApp();
    await openTab("Ideas");
    await fireEvent.changeText(screen.getByLabelText("New idea"), "Stargazing on the roof");
    await fireEvent.press(screen.getByRole("button", { name: "Add" }));
    expect(store().customIdeas[0].title).toBe("Stargazing on the roof");
    expect(screen.getByText("Stargazing on the roof")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Delete Stargazing on the roof" }));
    expect(store().customIdeas).toHaveLength(0);
  });
});

describe("Plans", () => {
  const plan = (over: Partial<Plan>): Plan => ({
    id: Math.random().toString(36),
    title: "Dinner",
    scheduledAtIso: new Date().toISOString(),
    reminderOffset: "none",
    createdAtIso: new Date().toISOString(),
    ...over,
  });

  it("splits upcoming and past plans in the right order", () => {
    const now = Date.parse("2026-06-10T12:00:00Z");
    const a = plan({ id: "a", scheduledAtIso: "2026-06-12T12:00:00Z" });
    const b = plan({ id: "b", scheduledAtIso: "2026-06-11T12:00:00Z" });
    const c = plan({ id: "c", scheduledAtIso: "2026-06-01T12:00:00Z" });
    const d = plan({ id: "d", scheduledAtIso: "2026-06-20T12:00:00Z", completedAtIso: "2026-06-09T00:00:00Z" });
    const { upcoming, past } = splitPlans([a, b, c, d], now);
    expect(upcoming.map((p) => p.id)).toEqual(["b", "a"]);
    expect(past.map((p) => p.id)).toEqual(["d", "c"]);
  });

  it("shows an empty state that sends you to the ball", async () => {
    await renderApp();
    await openTab("Plans");
    expect(screen.getByText("No dates on the books yet")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Ask the ball" }));
    await wait();
    expect(screen.getByText("What should we do?")).toBeTruthy();
  });

  it("lists a saved date and marks it done", async () => {
    const idea = { id: SEED_IDEAS[5].id, title: SEED_IDEAS[5].title, category: SEED_IDEAS[5].category, isCustom: false };
    await act(() =>
      store().savePlan({ idea, scheduledAtIso: new Date(Date.now() + 86400000).toISOString(), reminderOffset: "none" }),
    );
    await renderApp();
    await openTab("Plans");
    expect(screen.getByText(idea.title)).toBeTruthy();
    expect(screen.getByText("1 coming up")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Mark as done" }));
    expect(store().plans[0].completedAtIso).toBeTruthy();
    expect(screen.getByText("Done and past")).toBeTruthy();
  });
});

describe("Settings", () => {
  it("switches the liquid", async () => {
    await renderApp();
    await openTab("Settings");
    await fireEvent.press(screen.getByRole("radio", { name: "Date Night liquid" }));
    expect(store().settings.themeId).toBe("dateNight");
    expect(screen.getByText("Date Night: A nod to the pink date ball")).toBeTruthy();
  });

  it("toggles sound and haptics and sets sensitivity", async () => {
    await renderApp();
    await openTab("Settings");
    await fireEvent.press(screen.getByRole("switch", { name: "Sound" }));
    await fireEvent.press(screen.getByRole("switch", { name: "Haptics" }));
    await fireEvent.press(screen.getByRole("radio", { name: "5" }));
    expect(store().settings).toMatchObject({ soundEnabled: false, hapticsEnabled: false, shakeSensitivity: 5 });
    expect(screen.getByText("Barely a wiggle")).toBeTruthy();
  });

  it("saves both names for Face Off", async () => {
    await renderApp();
    await openTab("Settings");
    await fireEvent.changeText(screen.getByLabelText("Your name"), "Joe");
    await fireEvent.changeText(screen.getByLabelText("Partner name"), "Sam");
    expect(store().settings).toMatchObject({ yourName: "Joe", partnerName: "Sam" });
  });

  it("shows locked achievements until they're earned", async () => {
    await renderApp();
    await openTab("Settings");
    expect(screen.getAllByLabelText("Locked achievement")).toHaveLength(ACHIEVEMENTS.length);
  });
});

describe("icons", () => {
  it("only uses glyphs that exist in Ionicons", () => {
    const names = [...ACHIEVEMENTS.map((a) => a.icon), ...Object.values(CATEGORY_ICONS), ...Object.values(TAB_ICONS).flat()];
    const missing = names.filter((n) => !(n in Ionicons.glyphMap));
    expect(missing).toEqual([]);
    expect(CATEGORIES.every((c) => c in CATEGORY_ICONS)).toBe(true);
  });
});
