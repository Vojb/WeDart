import type {
  X01CompletedGame,
  X01CompletedGamePlayer,
} from "../store/useHistoryStore";

interface X01VisitScore {
  score: number;
  darts: number;
}

interface X01LegPlayer {
  id: number;
  dartsThrown: number;
  rounds100Plus: number;
  rounds140Plus: number;
  rounds180: number;
  checkoutAttempts: number;
  checkoutSuccess: number;
  scores: X01VisitScore[];
}

interface X01LegSummary {
  winnerId: number;
  players: X01LegPlayer[];
}

interface FinishedX01Player extends X01LegPlayer {
  name: string;
  score: number;
  initialScore: number;
}

export interface FinishedX01Game {
  id: string;
  gameType: string;
  startedAt: number;
  isDoubleOut: boolean;
  isDoubleIn: boolean;
  totalLegs?: number;
  legsWon?: Record<number, number>;
  players: FinishedX01Player[];
  /** Every completed leg, including the match-winning one. */
  matchLegStats?: X01LegSummary[];
}

const sumScores = (scores: X01VisitScore[]) =>
  scores.reduce((sum, s) => sum + s.score, 0);

/**
 * History entry for a finished X01 match.
 *
 * Player state is reset at the start of every leg, so the live player objects
 * only hold the final leg. Stats are summed over every completed leg instead,
 * so a best-of-5 saves all five legs, not just the last one.
 */
export const toX01CompletedGame = (game: FinishedX01Game): X01CompletedGame => {
  const legs: X01LegSummary[] = game.matchLegStats?.length
    ? game.matchLegStats
    : [
        {
          winnerId: game.players.find((p) => p.score === 0)?.id ?? -1,
          players: game.players,
        },
      ];

  const legsWon = game.legsWon ?? {};
  const legsWonValues = Object.values(legsWon);
  const topLegs = legsWonValues.length ? Math.max(...legsWonValues) : 0;
  const winnerByLegs =
    topLegs > 0
      ? game.players.find((p) => (legsWon[p.id] ?? 0) === topLegs)
      : undefined;
  const winner = winnerByLegs ?? game.players.find((p) => p.score === 0);

  const players: X01CompletedGamePlayer[] = game.players.map((player) => {
    const legEntries = legs
      .map((leg) => ({
        leg,
        stats: leg.players.find((p) => p.id === player.id),
      }))
      .filter(
        (e): e is { leg: X01LegSummary; stats: X01LegPlayer } => !!e.stats
      );

    const dartsThrown = legEntries.reduce((n, e) => n + e.stats.dartsThrown, 0);
    const pointsScored = legEntries.reduce(
      (n, e) => n + sumScores(e.stats.scores),
      0
    );
    const visits = legEntries.reduce(
      (n, e) => n + Math.ceil(e.stats.dartsThrown / 3),
      0
    );
    const scores = legEntries.flatMap((e) => e.stats.scores);
    const wonLegs = legEntries.filter((e) => e.leg.winnerId === player.id);
    const checkouts = wonLegs
      .map((e) => e.stats.scores[e.stats.scores.length - 1]?.score ?? 0)
      .filter((s) => s > 0);
    const wonLegDarts = wonLegs.map((e) => e.stats.dartsThrown).filter((d) => d > 0);

    return {
      id: player.id,
      name: player.name,
      initialScore: player.initialScore,
      finalScore: player.score,
      dartsThrown,
      pointsScored,
      rounds100Plus: legEntries.reduce((n, e) => n + e.stats.rounds100Plus, 0),
      rounds140Plus: legEntries.reduce((n, e) => n + e.stats.rounds140Plus, 0),
      rounds180: legEntries.reduce((n, e) => n + e.stats.rounds180, 0),
      checkoutSuccess: legEntries.reduce((n, e) => n + e.stats.checkoutSuccess, 0),
      checkoutAttempts: legEntries.reduce((n, e) => n + e.stats.checkoutAttempts, 0),
      avgPerDart: dartsThrown > 0 ? pointsScored / dartsThrown : 0,
      avgPerRound: visits > 0 ? pointsScored / visits : 0,
      legsWon: legsWon[player.id] ?? wonLegs.length,
      highestVisit: scores.reduce((m, s) => Math.max(m, s.score), 0),
      highestCheckout: checkouts.length ? Math.max(...checkouts) : 0,
      bestLegDarts: wonLegDarts.length ? Math.min(...wonLegDarts) : undefined,
      scores: scores.map((s) => ({ score: s.score, darts: s.darts })),
    };
  });

  return {
    id: game.id,
    gameType: game.gameType,
    timestamp: Date.now(),
    duration: Math.floor((Date.now() - game.startedAt) / 1000),
    isDoubleOut: game.isDoubleOut,
    isDoubleIn: game.isDoubleIn,
    totalLegs: game.totalLegs,
    winnerId: winner ? winner.id : null,
    players,
  };
};
