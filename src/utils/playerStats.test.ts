import { describe, expect, it } from "vitest";
import { computePlayerStats } from "./playerStats";
import { toX01CompletedGame, FinishedX01Game } from "./x01History";
import type {
  CompletedGame,
  CricketCompletedGame,
  HalveItCompletedGame,
  WarmupCompletedGame,
} from "../store/useHistoryStore";

const legPlayer = (
  id: number,
  scores: number[],
  extra: Partial<{ checkoutAttempts: number; checkoutSuccess: number }> = {}
) => ({
  id,
  dartsThrown: scores.length * 3,
  rounds100Plus: scores.filter((s) => s >= 100).length,
  rounds140Plus: scores.filter((s) => s >= 140).length,
  rounds180: scores.filter((s) => s === 180).length,
  checkoutAttempts: extra.checkoutAttempts ?? 0,
  checkoutSuccess: extra.checkoutSuccess ?? 0,
  scores: scores.map((score) => ({ score, darts: 3 })),
});

// Best of 3, 101: Anna wins leg 1 and leg 3, Bo wins leg 2.
const bestOfThree: FinishedX01Game = {
  id: "x01-1",
  gameType: "101",
  startedAt: Date.now() - 60_000,
  isDoubleOut: true,
  isDoubleIn: false,
  totalLegs: 3,
  legsWon: { 1: 2, 2: 1 },
  matchLegStats: [
    {
      winnerId: 1,
      players: [
        legPlayer(1, [60, 41], { checkoutAttempts: 1, checkoutSuccess: 1 }),
        legPlayer(2, [20]),
      ],
    },
    {
      winnerId: 2,
      players: [
        legPlayer(1, [10, 10]),
        legPlayer(2, [100, 1], { checkoutAttempts: 2, checkoutSuccess: 1 }),
      ],
    },
    {
      winnerId: 1,
      players: [
        legPlayer(1, [1, 100], { checkoutAttempts: 1, checkoutSuccess: 1 }),
        legPlayer(2, [50]),
      ],
    },
  ],
  // Live player state only holds the final leg.
  players: [
    { ...legPlayer(1, [1, 100]), name: "Anna", score: 0, initialScore: 101 },
    { ...legPlayer(2, [50]), name: "Bo", score: 51, initialScore: 101 },
  ],
};

describe("toX01CompletedGame", () => {
  it("sums stats over every leg, not just the last one", () => {
    const game = toX01CompletedGame(bestOfThree);
    const anna = game.players.find((p) => p.id === 1)!;

    expect(game.winnerId).toBe(1);
    expect(game.totalLegs).toBe(3);
    expect(anna.dartsThrown).toBe(18);
    expect(anna.pointsScored).toBe(222);
    expect(anna.scores).toHaveLength(6);
    expect(anna.legsWon).toBe(2);
    expect(anna.rounds100Plus).toBe(1);
    expect(anna.checkoutAttempts).toBe(2);
    expect(anna.checkoutSuccess).toBe(2);
    expect(anna.highestCheckout).toBe(100);
    expect(anna.bestLegDarts).toBe(6);
    expect(anna.highestVisit).toBe(100);
  });

  it("names the match winner by legs won", () => {
    const game = toX01CompletedGame({
      ...bestOfThree,
      legsWon: { 1: 1, 2: 2 },
    });
    expect(game.winnerId).toBe(2);
  });
});

const cricket: CricketCompletedGame = {
  id: "c-1",
  gameType: "cricket",
  timestamp: 3000,
  duration: 100,
  winnerId: 2,
  cutThroat: false,
  players: [
    { id: 1, name: "Anna", dartsThrown: 30, marks: 20, closedNumbers: [], totalPoints: 40, scores: [] },
    { id: 2, name: "Bo", dartsThrown: 30, marks: 25, closedNumbers: [], totalPoints: 60, scores: [] },
  ],
};

const halveIt: HalveItCompletedGame = {
  id: "h-1",
  gameType: "halveit",
  timestamp: 2000,
  duration: 100,
  winnerId: 1,
  mode: "default",
  players: [
    {
      id: 1,
      name: "Anna",
      dartsThrown: 21,
      finalScore: 250,
      rounds: [
        { roundNumber: 1, roundType: "number", score: 0, pointsGained: 0, isHalved: true },
      ],
    },
    { id: 2, name: "Bo", dartsThrown: 21, finalScore: 100, rounds: [] },
  ],
};

const warmup: WarmupCompletedGame = {
  id: "w-1",
  gameType: "warmup",
  timestamp: 1000,
  duration: 100,
  winnerId: 1,
  dartCount: 30,
  players: [{ id: 1, name: "Anna", dartsThrown: 30, finalScore: 40, rounds: [] }],
};

describe("computePlayerStats", () => {
  const x01 = { ...toX01CompletedGame(bestOfThree), timestamp: 4000 };
  const games: CompletedGame[] = [warmup, halveIt, cricket, x01];

  it("covers every game mode the player took part in", () => {
    const stats = computePlayerStats(1, games);

    expect(stats.totalMatches).toBe(4);
    // Warmup was solo, so it does not count towards the win rate.
    expect(stats.versusMatches).toBe(3);
    expect(stats.wins).toBe(2);
    expect(stats.winRate).toBeCloseTo(2 / 3);
    expect(stats.lastPlayed).toBe(4000);

    expect(stats.x01?.threeDartAvg).toBeCloseTo(37);
    expect(stats.x01?.checkoutRate).toBe(1);
    expect(stats.cricket?.marksPerRound).toBeCloseTo(2);
    expect(stats.cricket?.wins).toBe(0);
    expect(stats.hiddenCricket).toBeNull();
    expect(stats.halveIt?.bestScore).toBe(250);
    expect(stats.halveIt?.halvedRounds).toBe(1);
    expect(stats.warmup?.avgHitRate).toBe(40);
  });

  it("lists matches newest first with result and opponents", () => {
    const { matches } = computePlayerStats(1, games);
    expect(matches.map((m) => m.gameId)).toEqual(["x01-1", "c-1", "h-1", "w-1"]);
    expect(matches[0]).toMatchObject({ result: "won", opponents: ["Bo"], keyStat: "Avg 37.0" });
    expect(matches[1]).toMatchObject({ result: "lost", keyStat: "2.00 MPR" });
    expect(matches[3]).toMatchObject({ result: "solo", opponents: [] });
  });

  it("falls back for X01 games saved before match-wide fields existed", () => {
    const legacy = toX01CompletedGame(bestOfThree);
    for (const p of legacy.players) {
      delete p.pointsScored;
      delete p.highestVisit;
      delete p.legsWon;
    }
    const stats = computePlayerStats(1, [legacy]);
    expect(stats.x01?.threeDartAvg).toBeCloseTo(37);
    expect(stats.x01?.highestVisit).toBe(100);
  });

  it("returns empty stats for a player with no matches", () => {
    const stats = computePlayerStats(99, games);
    expect(stats.totalMatches).toBe(0);
    expect(stats.winRate).toBeNull();
    expect(stats.x01).toBeNull();
  });
});
