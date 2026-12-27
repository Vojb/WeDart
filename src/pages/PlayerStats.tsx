import React, { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Box,
  Chip,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ArrowBack, KeyboardArrowRight } from "@mui/icons-material";
import { useStore } from "../store/useStore";
import { useHistoryStore } from "../store/useHistoryStore";
import {
  CricketSummary,
  MatchResult,
  computePlayerStats,
} from "../utils/playerStats";

const pct = (value: number | null) =>
  value === null ? "–" : `${Math.round(value * 100)}%`;

const formatDate = (timestamp: number) =>
  new Date(timestamp).toLocaleDateString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

interface Stat {
  label: string;
  value: string | number;
}

const StatGrid: React.FC<{ stats: Stat[] }> = ({ stats }) => (
  <Box
    sx={{
      display: "grid",
      gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(4, 1fr)" },
      gap: 1,
    }}
  >
    {stats.map((stat) => (
      <Box
        key={stat.label}
        sx={{
          p: 1.25,
          borderRadius: 1,
          bgcolor: (t) => alpha(t.palette.text.primary, 0.04),
        }}
      >
        <Typography variant="caption" color="text.secondary" component="div">
          {stat.label}
        </Typography>
        <Typography
          variant="h6"
          component="div"
          sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
        >
          {stat.value}
        </Typography>
      </Box>
    ))}
  </Box>
);

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
    <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
      {title}
    </Typography>
    {children}
  </Paper>
);

const cricketStats = (s: CricketSummary): Stat[] => [
  { label: "Matches", value: s.matches },
  { label: "Wins", value: s.wins },
  { label: "Marks / round", value: s.marksPerRound.toFixed(2) },
  { label: "Best MPR", value: s.bestMarksPerRound.toFixed(2) },
  { label: "Total marks", value: s.totalMarks },
  { label: "Avg points", value: Math.round(s.avgPoints) },
];

const RESULT_CHIP: Record<
  MatchResult,
  { label: string; color: "success" | "default" | "info" }
> = {
  won: { label: "Won", color: "success" },
  lost: { label: "Lost", color: "default" },
  solo: { label: "Solo", color: "info" },
};

const PlayerStats: React.FC = () => {
  const { playerId } = useParams();
  const navigate = useNavigate();
  const id = Number(playerId);
  const player = useStore((state) => state.players.find((p) => p.id === id));
  const completedGames = useHistoryStore((state) => state.completedGames);

  const stats = useMemo(
    () => computePlayerStats(id, completedGames),
    [id, completedGames]
  );

  // A deleted player still has history; show the name it was saved under.
  const name =
    player?.name ??
    completedGames
      .flatMap((g): { id: number; name: string }[] => g.players)
      .find((p) => p.id === id)?.name ??
    "Unknown player";

  return (
    <Box sx={{ p: 1, height: "100%" }}>
      <Paper
        sx={{
          p: 2,
          height: "100%",
          overflow: "auto",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
          <IconButton aria-label="back to players" onClick={() => navigate("/players")}>
            <ArrowBack />
          </IconButton>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h5" sx={{ fontWeight: 700 }} noWrap>
              {name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {stats.lastPlayed
                ? `Last played ${formatDate(stats.lastPlayed)}`
                : "No finished matches yet"}
            </Typography>
          </Box>
        </Box>

        {stats.totalMatches === 0 ? (
          <Typography color="text.secondary" sx={{ mt: 2, textAlign: "center" }}>
            Stats appear here after {name} finishes a match in any game mode.
          </Typography>
        ) : (
          <>
            <Section title="Overview">
              <StatGrid
                stats={[
                  { label: "Matches", value: stats.totalMatches },
                  { label: "Wins", value: stats.wins },
                  { label: "Win rate", value: pct(stats.winRate) },
                  {
                    label: "X01 average",
                    value: stats.x01 ? stats.x01.threeDartAvg.toFixed(1) : "–",
                  },
                ]}
              />
            </Section>

            {stats.x01 && (
              <Section title="X01">
                <StatGrid
                  stats={[
                    { label: "Matches", value: stats.x01.matches },
                    { label: "Wins", value: stats.x01.wins },
                    { label: "Legs won", value: stats.x01.legsWon },
                    { label: "3-dart avg", value: stats.x01.threeDartAvg.toFixed(1) },
                    { label: "Best match avg", value: stats.x01.bestMatchAvg.toFixed(1) },
                    { label: "Checkout %", value: pct(stats.x01.checkoutRate) },
                    { label: "Highest checkout", value: stats.x01.highestCheckout || "–" },
                    { label: "Best leg", value: stats.x01.bestLegDarts ? `${stats.x01.bestLegDarts} darts` : "–" },
                    { label: "Highest visit", value: stats.x01.highestVisit },
                    { label: "100+", value: stats.x01.tons },
                    { label: "140+", value: stats.x01.ton40s },
                    { label: "180s", value: stats.x01.oneEighties },
                  ]}
                />
              </Section>
            )}

            {stats.cricket && (
              <Section title="Cricket">
                <StatGrid stats={cricketStats(stats.cricket)} />
              </Section>
            )}

            {stats.hiddenCricket && (
              <Section title="Hidden Cricket">
                <StatGrid stats={cricketStats(stats.hiddenCricket)} />
              </Section>
            )}

            {stats.halveIt && (
              <Section title="Halve It">
                <StatGrid
                  stats={[
                    { label: "Matches", value: stats.halveIt.matches },
                    { label: "Wins", value: stats.halveIt.wins },
                    { label: "Avg score", value: Math.round(stats.halveIt.avgScore) },
                    { label: "Best score", value: stats.halveIt.bestScore },
                    { label: "Rounds halved", value: stats.halveIt.halvedRounds },
                  ]}
                />
              </Section>
            )}

            {stats.warmup && (
              <Section title="Warmup">
                <StatGrid
                  stats={[
                    { label: "Sessions", value: stats.warmup.sessions },
                    { label: "Avg hit rate", value: `${stats.warmup.avgHitRate.toFixed(0)}%` },
                    { label: "Best hit rate", value: `${stats.warmup.bestHitRate.toFixed(0)}%` },
                    { label: "Darts thrown", value: stats.warmup.dartsThrown },
                  ]}
                />
              </Section>
            )}

            <Section title={`All matches (${stats.matches.length})`}>
              <List disablePadding>
                {stats.matches.map((match, index) => {
                  const chip = RESULT_CHIP[match.result];
                  return (
                    <React.Fragment key={match.gameId}>
                      {index > 0 && <Divider component="li" />}
                      <ListItemButton
                        onClick={() =>
                          navigate(`/history?game=${encodeURIComponent(match.gameId)}`)
                        }
                        sx={{ px: 1, gap: 1 }}
                      >
                        <ListItemText
                          primary={
                            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                              <Typography component="span" sx={{ fontWeight: 600 }}>
                                {match.title}
                              </Typography>
                              <Chip size="small" label={chip.label} color={chip.color} />
                            </Box>
                          }
                          secondary={[
                            formatDate(match.timestamp),
                            match.opponents.length
                              ? `vs ${match.opponents.join(", ")}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        />
                        <Typography
                          variant="body2"
                          sx={{ fontWeight: 600, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}
                        >
                          {match.keyStat}
                        </Typography>
                        <KeyboardArrowRight color="action" />
                      </ListItemButton>
                    </React.Fragment>
                  );
                })}
              </List>
            </Section>
          </>
        )}
      </Paper>
    </Box>
  );
};

export default PlayerStats;
