import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import X01CleanView from "./x01-clean-view";
import type { GamePlayer } from "../../store/useX01Store";

const player = (id: number, name: string, scores: number[]): GamePlayer =>
  ({
    id,
    name,
    score: 501 - scores.reduce((a, b) => a + b, 0),
    initialScore: 501,
    dartsThrown: scores.length * 3,
    scores: scores.map((score) => ({ score, darts: 3 })),
    rounds100Plus: 0,
    rounds140Plus: 0,
    rounds180: 0,
    checkoutAttempts: 0,
    checkoutSuccess: 0,
    avgPerDart: 0,
    avgPerRound: 0,
    lastRoundScore: 0,
    dartHits: {},
  }) as unknown as GamePlayer;

// Anna has thrown 60 (remain 441); it is Bo's turn in round 1 (remain 501).
const setup = () => {
  const onScore = vi.fn();
  const onReplaceScore = vi.fn();
  const players: [GamePlayer, GamePlayer] = [
    player(1, "Anna", [60]),
    player(2, "Bo", []),
  ];
  render(
    <X01CleanView
      players={players}
      currentPlayerIndex={1}
      currentPlayerScore={501}
      isDoubleOut
      onScore={onScore}
      onReplaceScore={onReplaceScore}
    />
  );
  return { onScore, onReplaceScore };
};

const type = (digits: string) => {
  for (const d of digits) fireEvent.click(screen.getByRole("button", { name: d }));
};

describe("X01CleanView remain entry", () => {
  it("labels the column Remain", () => {
    setup();
    expect(screen.getAllByText("Remain")).toHaveLength(2);
  });

  it("typed number + tap on your Remain scores the difference", () => {
    const { onScore } = setup();
    type("456");
    fireEvent.click(screen.getByRole("button", { name: "Bo round 1 remaining" }));
    expect(onScore).toHaveBeenCalledWith(45, 3, 1);
  });

  it("rejects a remaining that would mean more than 180", () => {
    const { onScore, onReplaceScore } = setup();
    type("300"); // 501 - 300 = 201
    fireEvent.click(screen.getByRole("button", { name: "Bo round 1 remaining" }));
    expect(onScore).not.toHaveBeenCalled();
    expect(onReplaceScore).not.toHaveBeenCalled();
  });

  it("rejects a remaining higher than before the round", () => {
    const { onScore } = setup();
    type("502");
    fireEvent.click(screen.getByRole("button", { name: "Bo round 1 remaining" }));
    expect(onScore).not.toHaveBeenCalled();
  });

  it("corrects an earlier round from its Remain cell", () => {
    const { onReplaceScore } = setup();
    type("450"); // Anna round 1: 501 - 450 = 51
    fireEvent.click(screen.getByRole("button", { name: "Anna round 1 remaining" }));
    expect(onReplaceScore).toHaveBeenCalledWith(0, 0, 51);
  });

  it("a remaining of 0 asks how many darts finished it", () => {
    const onScore = vi.fn();
    // Bo has 100 left in round 4; Anna has already thrown round 4.
    render(
      <X01CleanView
        players={[player(1, "Anna", [60, 60, 60, 60]), player(2, "Bo", [180, 180, 41])]}
        currentPlayerIndex={1}
        currentPlayerScore={100}
        isDoubleOut
        onScore={onScore}
        onReplaceScore={vi.fn()}
      />
    );
    type("0");
    fireEvent.click(screen.getByRole("button", { name: "Bo round 4 remaining" }));
    expect(screen.getByText("Finish — darts used?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    expect(onScore).toHaveBeenCalledWith(100, 2, 2);
  });

  it("leaves Remain empty until the round is scored", () => {
    setup();
    expect(screen.getByRole("button", { name: "Anna round 1 remaining" })).toHaveTextContent("441");
    expect(screen.getByRole("button", { name: "Bo round 1 remaining" })).toHaveTextContent(/^$/);
  });
});

const pressEnter = () =>
  fireEvent.click(screen.getByTestId("CheckCircleIcon").closest("button")!);

describe("X01CleanView editing an old score", () => {
  it("tap an old score, type, ✓ replaces it", () => {
    const { onScore, onReplaceScore } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Anna round 1 score" }));
    expect(screen.getByRole("status")).toHaveTextContent("Editing Anna · round 1");
    type("100");
    pressEnter();
    expect(onReplaceScore).toHaveBeenCalledWith(0, 0, 100);
    expect(onScore).not.toHaveBeenCalled();
    // Back to the live turn afterwards
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("cancel (or tapping the cell again) leaves the score alone", () => {
    const { onReplaceScore } = setup();
    const cell = screen.getByRole("button", { name: "Anna round 1 score" });
    fireEvent.click(cell);
    type("9");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    fireEvent.click(cell);
    fireEvent.click(cell);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(onReplaceScore).not.toHaveBeenCalled();
  });

  it("ignores taps on cells that have no score yet", () => {
    const onScore = vi.fn();
    // Round 2: Anna's turn; Bo's round 2 is still empty.
    render(
      <X01CleanView
        players={[player(1, "Anna", [60]), player(2, "Bo", [45])]}
        currentPlayerIndex={0}
        currentPlayerScore={441}
        isDoubleOut
        onScore={onScore}
        onReplaceScore={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Bo round 2 score" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    type("60");
    pressEnter();
    expect(onScore).toHaveBeenCalledWith(60, 3, 1);
  });
});

const renderBoWith = (boScores: number[], left: number) => {
  const onScore = vi.fn();
  render(
    <X01CleanView
      players={[player(1, "Anna", boScores.map(() => 20)), player(2, "Bo", boScores.slice(0, -1))]}
      currentPlayerIndex={1}
      currentPlayerScore={left}
      isDoubleOut
      onScore={onScore}
      onReplaceScore={vi.fn()}
    />
  );
  return onScore;
};

describe("X01CleanView valid visits", () => {
  it("rejects a visit three darts cannot make", () => {
    const { onScore } = setup();
    type("179");
    pressEnter();
    expect(onScore).not.toHaveBeenCalled();
  });

  it("records 141 out with 3 darts without asking", () => {
    // Bo: 180 + 180 = 360 thrown, 141 left
    const onScore = renderBoWith([180, 180, 0], 141);
    type("141");
    pressEnter();
    expect(screen.queryByText("Finish — darts used?")).not.toBeInTheDocument();
    expect(onScore).toHaveBeenCalledWith(141, 3, 2);
  });

  it("rejects a finish that cannot be checked out (159)", () => {
    const onScore = renderBoWith([180, 162, 0], 159);
    type("159");
    pressEnter();
    expect(onScore).not.toHaveBeenCalled();
    expect(screen.queryByText("Finish — darts used?")).not.toBeInTheDocument();
  });

  it("only offers dart counts the finish allows", () => {
    renderBoWith([180, 180, 41, 0], 100);
    type("100");
    pressEnter();
    expect(screen.getByRole("button", { name: "1" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "2" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "3" })).toBeEnabled();
  });
});

