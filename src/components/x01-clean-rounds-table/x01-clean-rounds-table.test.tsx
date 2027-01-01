import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import X01CleanRoundsTable from "./x01-clean-rounds-table";
import type { GamePlayer } from "../../store/useX01Store";

const player = (
  id: number,
  name: string,
  visits: { score: number; darts?: number }[],
): GamePlayer =>
  ({
    id,
    name,
    initialScore: 501,
    score: 501 - visits.reduce((a, v) => a + v.score, 0),
    dartsThrown: visits.reduce((a, v) => a + (v.darts ?? 3), 0),
    scores: visits.map((v) => ({ score: v.score, darts: v.darts ?? 3 })),
  }) as unknown as GamePlayer;

const dartsColumn = () => {
  const rows = screen.getByTestId("x01-clean-rounds");
  // Six cells per round; the Darts cell is the 4th.
  const cells = Array.from(rows.firstElementChild!.children);
  const out: string[] = [];
  for (let i = 3; i < cells.length; i += 6) out.push(cells[i].textContent ?? "");
  return out;
};

const renderTable = (players: [GamePlayer, GamePlayer]) =>
  render(
    <X01CleanRoundsTable
      players={players}
      selectedCell={{ playerIndex: 0, roundIndex: 0 }}
      onSelectCell={() => {}}
      onRemainTap={() => {}}
      inputValue=""
    />,
  );

describe("X01CleanRoundsTable darts column", () => {
  it("counts one player's darts per round (3, 6, 9), not both players'", () => {
    renderTable([
      player(1, "Anna", [{ score: 60 }, { score: 60 }, { score: 60 }]),
      player(2, "Bo", [{ score: 45 }, { score: 45 }, { score: 45 }]),
    ]);
    expect(dartsColumn()).toEqual(["3", "6", "9", "–"]);
  });

  it("shows the finisher's darts in the checkout round", () => {
    // Bo: five 90s (450), then 51 out with 2 darts in round 6 = 17 darts.
    const bo = [90, 90, 90, 90, 90].map((score) => ({ score }));
    renderTable([
      player(1, "Anna", [60, 60, 60, 60, 60, 60].map((score) => ({ score }))),
      player(2, "Bo", [...bo, { score: 51, darts: 2 }]),
    ]);
    const col = dartsColumn();
    expect(col[5]).toBe("17");
    expect(within(screen.getByTestId("x01-clean-rounds")).queryByText("36")).toBeNull();
  });
});
