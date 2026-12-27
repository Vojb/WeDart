import {
  CompletedGame,
  CricketCompletedGamePlayer,
  HistoryCategory,
  X01CompletedGamePlayer,
  getGameTitle,
  getHistoryCategory,
  isCricketGame,
  isHalveItGame,
  isWarmupGame,
  isX01Game,
} from "../store/useHistoryStore";

export type MatchResult = "won" | "lost" | "solo";

export interface PlayerMatchRow {
  gameId: string;
  timestamp: number;
  title: string;
  category: HistoryCategory;
  result: MatchResult;
  opponents: string[];
  /** One headline number for the match, e.g. "Avg 54.2" or "2.10 MPR". */
  keyStat: string;
}

export interface X01Summary {
  matches: number;
  wins: number;
  legsWon: number;
  dartsThrown: number;
  /** Points per three darts over every X01 match. */
  threeDartAvg: number;
  bestMatchAvg: number;
  highestVisit: number;
  highestCheckout: number;
  /** Fewest darts in a won leg, or null if none recorded. */
  bestLegDarts: number | null;
  checkoutRate: number | null;
  tons: number;
  ton40s: number;
  oneEighties: number;
}

export interface CricketSummary {
  matches: number;
  wins: number;
  totalMarks: number;
  marksPerRound: number;
  bestMarksPerRound: number;
  avgPoints: number;
}

export interface HalveItSummary {
  matches: number;
  wins: number;
  avgScore: number;
  bestScore: number;
  halvedRounds: number;
}

export interface WarmupSummary {
  sessions: number;
  avgHitRate: number;
  bestHitRate: number;
  dartsThrown: number;
}

export interface PlayerStats {
  totalMatches: number;
  /** Matches against at least one opponent. */
  versusMatches: number;
  wins: number;
  /** Wins as a share of versus matches, or null if none played. */
  winRate: number | null;
  lastPlayed: number | null;
  x01: X01Summary | null;
  cricket: CricketSummary | null;
  hiddenCricket: CricketSummary | null;
  halveIt: HalveItSummary | null;
  warmup: WarmupSummary | null;
  matches: PlayerMatchRow[];
}

const x01Points = (p: X01CompletedGamePlayer) =>
  p.pointsScored ?? p.scores.reduce((sum, s) => sum + s.score, 0);

const x01Average = (p: X01CompletedGamePlayer) =>
  p.dartsThrown > 0 ? (x01Points(p) * 3) / p.dartsThrown : 0;

const cricketMpr = (p: CricketCompletedGamePlayer) =>
  p.dartsThrown > 0 ? p.marks / (p.dartsThrown / 3) : 0;

const max = (values: number[]) => (values.length ? Math.max(...values) : 0);
const mean = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

function summarizeCricket(
  rows: { game: CompletedGame; player: CricketCompletedGamePlayer }[],
  playerId: number
): CricketSummary | null {
  if (!rows.length) return null;
  const marks = rows.reduce((n, r) => n + r.player.marks, 0);
  const darts = rows.reduce((n, r) => n + r.player.dartsThrown, 0);
  return {
    matches: rows.length,
    wins: rows.filter((r) => r.game.winnerId === playerId).length,
    totalMarks: marks,
    marksPerRound: darts > 0 ? marks / (darts / 3) : 0,
    bestMarksPerRound: max(rows.map((r) => cricketMpr(r.player))),
    avgPoints: mean(rows.map((r) => r.player.totalPoints)),
  };
}

/** Everything the player profile shows, computed from saved match history. */
export function computePlayerStats(
  playerId: number,
  games: CompletedGame[]
): PlayerStats {
  const played = games
    .filter((g) => g.players.some((p) => p.id === playerId))
    .sort((a, b) => b.timestamp - a.timestamp);

  const x01Rows: X01CompletedGamePlayer[] = [];
  const x01Wins: boolean[] = [];
  const cricketRows: { game: CompletedGame; player: CricketCompletedGamePlayer }[] = [];
  const hiddenRows: typeof cricketRows = [];
  const halveRows: { won: boolean; score: number; halved: number }[] = [];
  const warmupRows: { hitRate: number; darts: number }[] = [];

  const matches: PlayerMatchRow[] = played.map((game) => {
    const isSolo = game.players.length < 2;
    const won = game.winnerId === playerId;
    let keyStat = "";

    if (isX01Game(game)) {
      const p = game.players.find((pl) => pl.id === playerId)!;
      x01Rows.push(p);
      x01Wins.push(won);
      keyStat = `Avg ${x01Average(p).toFixed(1)}`;
    } else if (isCricketGame(game)) {
      const p = game.players.find((pl) => pl.id === playerId)!;
      (game.gameType === "hidden-cricket" ? hiddenRows : cricketRows).push({
        game,
        player: p,
      });
      keyStat = `${cricketMpr(p).toFixed(2)} MPR`;
    } else if (isHalveItGame(game)) {
      const p = game.players.find((pl) => pl.id === playerId)!;
      halveRows.push({
        won,
        score: p.finalScore,
        halved: p.rounds.filter((r) => r.isHalved).length,
      });
      keyStat = `Score ${p.finalScore}`;
    } else if (isWarmupGame(game)) {
      const p = game.players.find((pl) => pl.id === playerId)!;
      warmupRows.push({ hitRate: p.finalScore, darts: p.dartsThrown });
      keyStat = `${p.finalScore.toFixed(0)}% hits`;
    }

    return {
      gameId: game.id,
      timestamp: game.timestamp,
      title: getGameTitle(game),
      category: getHistoryCategory(game),
      result: isSolo ? "solo" : won ? "won" : "lost",
      opponents: game.players.filter((p) => p.id !== playerId).map((p) => p.name),
      keyStat,
    };
  });

  let x01: X01Summary | null = null;
  if (x01Rows.length) {
    const darts = x01Rows.reduce((n, p) => n + p.dartsThrown, 0);
    const points = x01Rows.reduce((n, p) => n + x01Points(p), 0);
    const attempts = x01Rows.reduce((n, p) => n + p.checkoutAttempts, 0);
    const successes = x01Rows.reduce((n, p) => n + p.checkoutSuccess, 0);
    const bestLegs = x01Rows
      .map((p) => p.bestLegDarts)
      .filter((d): d is number => typeof d === "number" && d > 0);
    x01 = {
      matches: x01Rows.length,
      wins: x01Wins.filter(Boolean).length,
      legsWon: x01Rows.reduce((n, p) => n + (p.legsWon ?? 0), 0),
      dartsThrown: darts,
      threeDartAvg: darts > 0 ? (points * 3) / darts : 0,
      bestMatchAvg: max(x01Rows.map(x01Average)),
      highestVisit: max(
        x01Rows.map((p) => p.highestVisit ?? max(p.scores.map((s) => s.score)))
      ),
      highestCheckout: max(x01Rows.map((p) => p.highestCheckout ?? 0)),
      bestLegDarts: bestLegs.length ? Math.min(...bestLegs) : null,
      checkoutRate: attempts > 0 ? successes / attempts : null,
      tons: x01Rows.reduce((n, p) => n + p.rounds100Plus, 0),
      ton40s: x01Rows.reduce((n, p) => n + p.rounds140Plus, 0),
      oneEighties: x01Rows.reduce((n, p) => n + p.rounds180, 0),
    };
  }

  const versus = matches.filter((m) => m.result !== "solo");
  const wins = versus.filter((m) => m.result === "won").length;

  return {
    totalMatches: matches.length,
    versusMatches: versus.length,
    wins,
    winRate: versus.length ? wins / versus.length : null,
    lastPlayed: played[0]?.timestamp ?? null,
    x01,
    cricket: summarizeCricket(cricketRows, playerId),
    hiddenCricket: summarizeCricket(hiddenRows, playerId),
    halveIt: halveRows.length
      ? {
          matches: halveRows.length,
          wins: halveRows.filter((r) => r.won).length,
          avgScore: mean(halveRows.map((r) => r.score)),
          bestScore: max(halveRows.map((r) => r.score)),
          halvedRounds: halveRows.reduce((n, r) => n + r.halved, 0),
        }
      : null,
    warmup: warmupRows.length
      ? {
          sessions: warmupRows.length,
          avgHitRate: mean(warmupRows.map((r) => r.hitRate)),
          bestHitRate: max(warmupRows.map((r) => r.hitRate)),
          dartsThrown: warmupRows.reduce((n, r) => n + r.darts, 0),
        }
      : null,
    matches,
  };
}
