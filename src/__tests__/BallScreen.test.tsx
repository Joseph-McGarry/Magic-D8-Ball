import { act, fireEvent, screen } from "@testing-library/react-native";
import { Accelerometer } from "expo-sensors";

import { renderApp } from "../test/render";
import { useAppStore } from "../state/store";

const store = () => useAppStore.getState();

/** Shake + reveal take a little under 1.5 s of animation. */
async function settle(ms = 2000) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true });
  store().resetAll();
});

afterEach(() => {
  jest.useRealTimers();
});

it("asks the ball and shows the idea it rolled", async () => {
  await renderApp();
  expect(screen.getByText("What should we do?")).toBeTruthy();

  await fireEvent.press(screen.getByTestId("magic-ball"));
  await settle();

  const rolledId = store().rolls[0].ideaIds[0];
  const title = store().getIdeaById(rolledId)!.title;
  expect(screen.getByTestId("idea-title")).toHaveTextContent(title);
  expect(screen.getByLabelText(`Magic 8 Ball. It says: ${title}`)).toBeTruthy();
});

it("saves the rolled idea as a plan", async () => {
  await renderApp();
  await fireEvent.press(screen.getByTestId("magic-ball"));
  await settle();

  await fireEvent.press(screen.getByRole("button", { name: "Save this date" }));
  await settle(600);
  expect(screen.getByRole("header", { name: "Save this date" })).toBeTruthy();

  await fireEvent.press(screen.getByRole("button", { name: "Save date" }));
  await settle(600);
  expect(store().plans).toHaveLength(1);
  expect(store().achievements.save_one.unlocked).toBe(true);
});

it("removes an idea from the pool with 'Not for us'", async () => {
  await renderApp();
  await fireEvent.press(screen.getByTestId("magic-ball"));
  await settle();
  const id = store().rolls[0].ideaIds[0];

  await fireEvent.press(screen.getByRole("button", { name: "Not for us" }));
  expect(store().history[id].includeInPool).toBe(false);
  expect(screen.getByText(/won’t come up again/)).toBeTruthy();
});

it("rolls when the phone is shaken", async () => {
  await renderApp();
  await settle(10); // let the accelerometer subscribe
  await act(async () => {
    (Accelerometer as any).__emit({ x: 2.5, y: 1.5, z: 1 });
  });
  await settle();
  expect(store().settings._stats.totalRolls).toBe(1);
  expect(screen.getByTestId("idea-title")).toBeTruthy();
});

it("ignores a second shake while the ball is still answering", async () => {
  await renderApp();
  await fireEvent.press(screen.getByTestId("magic-ball"));
  await fireEvent.press(screen.getByTestId("magic-ball"));
  await settle();
  expect(store().settings._stats.totalRolls).toBe(1);
});

it("offers two ideas and a coin flip in Face Off mode", async () => {
  await renderApp();
  await fireEvent.press(screen.getByRole("radio", { name: "Face Off" }));
  expect(store().settings.faceOffMode).toBe(true);

  await fireEvent.press(screen.getByTestId("magic-ball"));
  await settle();
  expect(screen.getByLabelText("Magic 8 Ball. It says: This or that?")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Flip for it" }));
  await settle(600);

  await fireEvent.press(screen.getByLabelText("Coin. Tap to pick who calls it"));
  await fireEvent.press(screen.getByRole("button", { name: "Heads" }));
  await settle(2000);
  expect(screen.getByTestId("faceoff-result")).toBeTruthy();

  await fireEvent.press(screen.getByRole("button", { name: "Save the winner" }));
  await settle(600);
  expect(store().settings._stats.totalFaceOffs).toBe(1);
  expect(screen.getByRole("button", { name: "Save date" })).toBeTruthy();
});

it("explains an empty pool and links to the idea pool", async () => {
  store().setAllCategories(false);
  await renderApp();
  await fireEvent.press(screen.getByTestId("magic-ball"));
  await settle();
  expect(screen.getByText("Your idea pool is empty")).toBeTruthy();
  expect(screen.getByLabelText("Magic 8 Ball. It says: Cannot predict now")).toBeTruthy();

  await fireEvent.press(screen.getByRole("button", { name: "Open idea pool" }));
  await settle(500);
  expect(screen.getByText("Idea pool")).toBeTruthy();
});
