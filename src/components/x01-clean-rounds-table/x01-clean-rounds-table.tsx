import React, { useEffect, useRef } from "react";
import { Box } from "@mui/material";
import { alpha, type Theme } from "@mui/material/styles";
import { GamePlayer } from "../../store/useX01Store";
import type { CellError, SelectedCell } from "../x01-clean-view/x01-clean-view";
import { fastTap } from "../../utils/fastTap";

interface X01CleanRoundsTableProps {
  players: [GamePlayer, GamePlayer];
  selectedCell: SelectedCell;
  onSelectCell: (cell: SelectedCell) => void;
  /** Tap on a Remain cell; with typed input it sets that round's remaining. */
  onRemainTap: (cell: SelectedCell) => void;
  /** Cell to flash red after impossible input (e.g. 179, or remain > 180 away). */
  inputError?: CellError | null;
  inputValue: string;
  /** Whose turn it is; their header gets an accent bar. */
  currentPlayerIndex?: number;
}

/** Round #, P1 scored, P1 to go, darts, P2 scored, P2 to go. */
const GRID_COLUMNS = "0.55fr 1fr 1fr 0.75fr 1fr 1fr";
/** Each visible round row is at least this tall before a 4th row fits. */
const MIN_ROW_PX_FOR_FOUR = 56;

/**
 * Numbers fill their cell: capped by cell height, and by width so three
 * digits ("180", "501") never overflow. Needs `container-type: size` on the cell.
 */
const FIT_NUMBER_FONT = "min(58cqh, calc((100cqw - 6px) / 1.85))";

const X01CleanRoundsTable: React.FC<X01CleanRoundsTableProps> = ({
  players,
  selectedCell,
  onSelectCell,
  onRemainTap,
  inputError,
  inputValue,
  currentPlayerIndex,
}) => {
  const [p1, p2] = players;
  const initialScore = p1.initialScore;
  // A new row appears only after both players have scored in the current round
  const rowCount = Math.min(p1.scores.length, p2.scores.length) + 1;
  const scrollRef = useRef<HTMLDivElement>(null);

  const toGo = (scores: { score: number }[], afterRound: number) =>
    initialScore -
    scores.slice(0, afterRound).reduce((acc, s) => acc + s.score, 0);

  /**
   * Darts one player has thrown through this round (3, 6, 9 …), not both
   * players added together. In the round someone checks out it is the
   * finisher's count, so a 2-dart finish shows e.g. 14, not 15.
   */
  const dartsThroughRound = (roundIndex: number) => {
    if (!p1.scores[roundIndex] && !p2.scores[roundIndex]) return "–";
    const dartsOf = (p: GamePlayer) =>
      p.scores.slice(0, roundIndex + 1).reduce((n, s) => n + (s.darts ?? 0), 0);
    const finisher = [p1, p2].find(
      (p) => p.scores[roundIndex] && toGo(p.scores, roundIndex + 1) === 0
    );
    const n = finisher ? dartsOf(finisher) : Math.max(dartsOf(p1), dartsOf(p2));
    return n > 0 ? n : "–";
  };

  // Keep the round being entered (or edited) on screen as rows are added.
  useEffect(() => {
    const row = scrollRef.current?.querySelector<HTMLElement>(
      `[data-round="${selectedCell.roundIndex}"]`
    );
    row?.scrollIntoView?.({ block: "nearest" });
  }, [selectedCell.roundIndex, rowCount]);

  /** Player 1 is gold (primary), player 2 green (secondary). */
  const playerColor = (theme: Theme, playerIndex: number) =>
    playerIndex === 0 ? theme.palette.primary.main : theme.palette.secondary.main;

  /** Column 1–2 belong to player 1, 4–5 to player 2; 0 and 3 are neutral. */
  const columnPlayer = (colIndex: number) =>
    colIndex === 1 || colIndex === 2 ? 0 : colIndex === 4 || colIndex === 5 ? 1 : null;

  const columnBg = (colIndex: number) => (theme: Theme) => {
    const owner = columnPlayer(colIndex);
    if (owner === null) return theme.palette.background.paper;
    const light = theme.palette.mode === "light";
    // Each player's block is tinted in their colour; "Scored" a little stronger.
    const isScored = colIndex === 1 || colIndex === 4;
    const strength = isScored ? (light ? 0.16 : 0.2) : light ? 0.08 : 0.1;
    return alpha(playerColor(theme, owner), strength);
  };

  /** Heavy rule either side of the Darts column splits the two players. */
  const dividerRule = (t: Theme) =>
    `3px solid ${alpha(t.palette.text.primary, 0.35)}`;
  const noRule = () => "none";
  const dividerSx = (colIndex: number) => ({
    borderLeft: colIndex === 3 ? dividerRule : noRule,
    borderRight: colIndex === 3 ? dividerRule : noRule,
  });

  const cellSx = (colIndex: number) => ({
    containerType: "size",
    minWidth: 0,
    minHeight: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    bgcolor: columnBg(colIndex),
    borderBottom: 1,
    borderBottomColor: "divider",
    ...dividerSx(colIndex),
    fontVariantNumeric: "tabular-nums",
    lineHeight: 1,
  });

  const numberSx = { fontSize: FIT_NUMBER_FONT, fontWeight: 600 };

  const hasError = (
    playerIndex: number,
    roundIndex: number,
    field: CellError["field"]
  ) =>
    inputError?.playerIndex === playerIndex &&
    inputError?.roundIndex === roundIndex &&
    inputError?.field === field;

  const errorSx = {
    bgcolor: (t: Theme) => alpha(t.palette.error.main, 0.45),
    boxShadow: (t: Theme) => `inset 0 0 0 3px ${t.palette.error.main}`,
  };

  const renderScoreCell = (
    player: GamePlayer,
    playerIndex: 0 | 1,
    roundIndex: number,
    colIndex: number
  ) => {
    const isSelected =
      selectedCell.playerIndex === playerIndex &&
      selectedCell.roundIndex === roundIndex;
    const value =
      isSelected && inputValue !== ""
        ? inputValue
        : (player.scores[roundIndex]?.score ?? "–");
    return (
      <Box
        role="button"
        aria-label={`${player.name} round ${roundIndex + 1} score`}
        aria-pressed={isSelected}
        {...fastTap(() => onSelectCell({ roundIndex, playerIndex }))}
        sx={{
          ...cellSx(colIndex),
          cursor: "pointer",
          ...(isSelected
            ? {
                bgcolor: "action.selected",
                boxShadow: (t: Theme) =>
                  `inset 0 0 0 3px ${playerColor(t, playerIndex)}`,
              }
            : {}),
          ...(hasError(playerIndex, roundIndex, "score") ? errorSx : {}),
        }}
      >
        <Box component="span" sx={{ ...numberSx, fontWeight: 700 }}>
          {value}
        </Box>
      </Box>
    );
  };

  const renderRemainCell = (
    player: GamePlayer,
    playerIndex: 0 | 1,
    roundIndex: number,
    colIndex: number
  ) => {
    const isError = hasError(playerIndex, roundIndex, "remain");
    return (
      <Box
        role="button"
        aria-label={`${player.name} round ${roundIndex + 1} remaining`}
        {...fastTap(() => onRemainTap({ roundIndex, playerIndex }))}
        sx={{
          ...cellSx(colIndex),
          cursor: "pointer",
          transition: "background-color 0.15s",
          ...(isError ? errorSx : {}),
        }}
      >
        <Box component="span" sx={numberSx}>
          {/* Stays empty until this round has been scored */}
          {player.scores[roundIndex] ? toGo(player.scores, roundIndex + 1) : ""}
        </Box>
      </Box>
    );
  };

  const headerLabelSx = {
    fontSize: { xs: "0.65rem", sm: "0.75rem" },
    color: "text.secondary",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    lineHeight: 1.2,
  } as const;

  const headerNameSx = {
    fontWeight: 700,
    fontSize: { xs: "0.85rem", sm: "1rem" },
    lineHeight: 1.2,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    maxWidth: "100%",
    px: 0.5,
  } as const;

  const renderHeaderName = (
    name: string,
    playerIndex: 0 | 1,
    gridColumn: string
  ) => {
    const isActive = currentPlayerIndex === playerIndex;
    return (
      <Box
        sx={{
          gridRow: 1,
          gridColumn,
          textAlign: "center",
          pt: 0.5,
          pb: 0.25,
          bgcolor: (t: Theme) =>
            alpha(playerColor(t, playerIndex), isActive ? 0.32 : 0.18),
          color: (t: Theme) => playerColor(t, playerIndex),
          boxShadow: (t: Theme) =>
            isActive ? `inset 0 -3px 0 ${playerColor(t, playerIndex)}` : "none",
          transition: "background-color 0.2s, box-shadow 0.2s",
          ...headerNameSx,
        }}
      >
        {name}
      </Box>
    );
  };

  return (
    <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      {/* Compact header: player names over their Scored / To go columns */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: GRID_COLUMNS,
          gridTemplateRows: "auto auto",
          borderBottom: 1,
          borderColor: "divider",
          flexShrink: 0,
        }}
      >
        <Box sx={{ gridRow: "1 / 3", gridColumn: 1, bgcolor: columnBg(0) }} />
{renderHeaderName(p1.name, 0, "2 / 4")}
        <Box
          sx={{
            gridRow: "1 / 3",
            gridColumn: 4,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            pb: 0.5,
            bgcolor: columnBg(3),
            ...dividerSx(3),
            ...headerLabelSx,
          }}
        >
          Darts
        </Box>
{renderHeaderName(p2.name, 1, "5 / 7")}
        {[
          { col: 2, label: "Scored" },
          { col: 3, label: "Remain" },
          { col: 5, label: "Scored" },
          { col: 6, label: "Remain" },
        ].map(({ col, label }) => (
          <Box
            key={col}
            sx={{
              gridRow: 2,
              gridColumn: col,
              textAlign: "center",
              pb: 0.5,
              bgcolor: columnBg(col - 1),
              ...headerLabelSx,
            }}
          >
            {label}
          </Box>
        ))}
      </Box>

      {/* Rounds: exactly 3 rows fill the space, or 4 when each can be ≥ 56px */}
      <Box
        ref={scrollRef}
        data-testid="x01-clean-rounds"
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          overscrollBehavior: "contain",
          containerType: "size",
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: GRID_COLUMNS,
            gridAutoRows: "calc(100cqh / 3)",
            [`@container (min-height: ${MIN_ROW_PX_FOR_FOUR * 4}px)`]: {
              gridAutoRows: "calc(100cqh / 4)",
            },
          }}
        >
          {Array.from({ length: rowCount }, (_, roundIndex) => (
            <React.Fragment key={roundIndex}>
              <Box data-round={roundIndex} sx={{ ...cellSx(0), color: "text.secondary" }}>
                <Box component="span" sx={{ fontSize: "min(38cqh, 50cqw)", fontWeight: 500 }}>
                  {roundIndex + 1}
                </Box>
              </Box>
              {renderScoreCell(p1, 0, roundIndex, 1)}
              {renderRemainCell(p1, 0, roundIndex, 2)}
              <Box sx={{ ...cellSx(3), color: "text.secondary" }}>
                <Box component="span" sx={{ ...numberSx, fontSize: "min(42cqh, calc((100cqw - 6px) / 1.85))", fontWeight: 500 }}>
                  {dartsThroughRound(roundIndex)}
                </Box>
              </Box>
              {renderScoreCell(p2, 1, roundIndex, 4)}
              {renderRemainCell(p2, 1, roundIndex, 5)}
            </React.Fragment>
          ))}
        </Box>
      </Box>
    </Box>
  );
};

export default X01CleanRoundsTable;
