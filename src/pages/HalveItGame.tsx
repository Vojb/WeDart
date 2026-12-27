import React, { useState, useEffect, useRef } from "react";
import {
  Box,
  Paper,
  Typography,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  List,
  ListItem,
  ListItemText,
  alpha,
  CircularProgress,
  LinearProgress,
  useTheme,
} from "@mui/material";
import {
  Undo,
  EmojiEvents,
  Cancel,
} from "@mui/icons-material";
import { useNavigate, useLocation } from "react-router-dom";
import { useHalveItStore, type HalveItRound } from "../store/useHalveItStore";
import { useHistoryStore } from "../store/useHistoryStore";
import { useStore } from "../store/useStore";
import VibrationButton from "../components/VibrationButton";
import HitCounterInput from "../components/hit-counter-input/hit-counter-input";
import PointsInput from "../components/points-input/points-input";
import TargetScoreInput from "../components/target-score-input/target-score-input";
import CountUp from "../components/count-up/count-up";
import { useGameSessionRoute } from "../hooks/useGameSessionRoute";
import { GAME_PATHS } from "../utils/gameSession";
import LeaveGameDialog from "../components/leave-game-dialog/leave-game-dialog";
import { fitScoreFontSize } from "../utils/fitScoreFontSize";
import { fastTap } from "../utils/fastTap";

/** Even grid columns for 3+ players so leftover boxes never stretch unevenly. */
const getPlayerGridColumns = (playerCount: number): number => {
  if (playerCount <= 2) return playerCount;
  if (playerCount === 3) return 3;
  if (playerCount === 4) return 2;
  if (playerCount <= 6) return 3;
  return 4;
};

const HalveItGame: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const {
    currentGame,
    recordRoundScore,
    undoLastScore,
    endGame,
  } = useHalveItStore();
  useGameSessionRoute(currentGame?.id, GAME_PATHS.halveit);
  const { addCompletedGame } = useHistoryStore();
  const { countdownDuration, performanceMode } = useStore();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [previewData, setPreviewData] = useState<{
    currentScore: number;
    pointsGained: number;
    newScore: number;
    isHalved: boolean;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const countdownTimerRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const progressIntervalRef = useRef<number | null>(null);
  const progressStartTimeRef = useRef<number>(0);
  const playerHeaderRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const pendingScoreRef = useRef<{
    playerId: number;
    roundIndex: number;
    data: { hits?: number; points?: number; totalScore?: number };
  } | null>(null);
  const gameSavedToHistoryRef = useRef<boolean>(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);

      if (!currentGame) {
        navigate("/halveit");
        return;
      } else if (currentGame.isGameFinished && !dialogOpen) {
        setDialogOpen(true);
        // Save game to history when it finishes
        if (!gameSavedToHistoryRef.current) {
          saveGameToHistory();
          gameSavedToHistoryRef.current = true;
        }
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [currentGame, navigate, dialogOpen]);

  // Reset game start time and saved flag when a new game starts
  useEffect(() => {
    if (currentGame && !currentGame.isGameFinished) {
      gameSavedToHistoryRef.current = false;
    }
  }, [currentGame]);

  // Save the completed game to history
  const saveGameToHistory = () => {
    if (!currentGame || !currentGame.isGameFinished) return;

    // Find the winner (player with highest score)
    const winner = currentGame.players.reduce((prev, current) =>
      prev.totalScore > current.totalScore ? prev : current
    );

    // Calculate game duration in seconds
    const gameDuration = Math.floor(
      (Date.now() - currentGame.startedAt) / 1000
    );

    // Helper function to calculate points gained in a round
    const calculateRoundData = (
      playerId: number,
      roundIndex: number
    ): { score: number; pointsGained: number; isHalved: boolean; hits?: number; points?: number; totalScore?: number } => {
      const round = currentGame.rounds[roundIndex];
      if (!round) {
        return { score: 0, pointsGained: 0, isHalved: false };
      }

      const playerScore = round.playerScores[playerId];
      if (!playerScore) {
        return { score: 0, pointsGained: 0, isHalved: false };
      }

      // Calculate score before this round
      let scoreBeforeRound = 0;
      for (let i = 0; i < roundIndex; i++) {
        const prevRound = currentGame.rounds[i];
        const prevScore = prevRound.playerScores[playerId];
        if (prevScore) {
          scoreBeforeRound = prevScore.score;
        }
      }

      const scoreAfterRound = playerScore.score;
      const pointsGained = scoreAfterRound - scoreBeforeRound;
      const isHalved = pointsGained < 0 || (round.roundType === "number" || round.roundType === "bull" ? playerScore.hits === 0 : round.roundType === "target-score" ? playerScore.totalScore !== 41 : playerScore.points === 0);

      return {
        score: scoreAfterRound,
        pointsGained,
        isHalved,
        hits: playerScore.hits,
        points: playerScore.points,
        totalScore: playerScore.totalScore,
      };
    };

    // Create the HalveItCompletedGame object
    const completedGame = {
      id: currentGame.id,
      gameType: "halveit" as const,
      timestamp: Date.now(),
      mode: currentGame.mode,
      duration: gameDuration,
      winnerId: winner ? winner.id : null,
      players: currentGame.players.map((player) => {
        // Build round-by-round data for this player
        const rounds = currentGame.rounds
          .map((round, roundIndex) => {
            const roundData = calculateRoundData(player.id, roundIndex);
            return {
              roundNumber: round.roundNumber,
              roundType: round.roundType,
              target: round.target,
              score: roundData.score,
              pointsGained: roundData.pointsGained,
              isHalved: roundData.isHalved,
              hits: roundData.hits,
              points: roundData.points,
              totalScore: roundData.totalScore,
            };
          })
          .filter((round) => {
            // Only include rounds where the player has a score
            const roundIndex = round.roundNumber - 1;
            return currentGame.rounds[roundIndex]?.playerScores[player.id] !== undefined;
          });

        return {
          id: player.id,
          name: player.name,
          dartsThrown: 0, // HalveIt doesn't track darts thrown
          finalScore: player.totalScore,
          rounds,
        };
      }),
    };

    // Add the completed game to history
    addCompletedGame(completedGame);
  };

  useEffect(() => {
    const handleBackButton = (e: PopStateEvent) => {
      if (currentGame && !currentGame.isGameFinished) {
        e.preventDefault();
        setLeaveDialogOpen(true);
        window.history.pushState(null, "", window.location.href);
      }
    };

    window.history.pushState(null, "", window.location.href);
    window.addEventListener("popstate", handleBackButton);

    return () => {
      window.removeEventListener("popstate", handleBackButton);
    };
  }, [currentGame, location.pathname]);

  // No auto-advance timer needed - player advances immediately after score is recorded

  // Reset preview when player changes (new turn starts)
  useEffect(() => {
    if (!currentGame || currentGame.isGameFinished) return;

    // Sort players to ensure correct order (same as store)
    const sortedPlayers = [...currentGame.players].sort((a, b) => {
      if (a.orderIndex !== b.orderIndex) {
        return a.orderIndex - b.orderIndex;
      }
      return a.id - b.id;
    });

    // Use the store's currentPlayerIndex directly on the sorted array
    const currentPlayer = sortedPlayers[currentGame.currentPlayerIndex] || sortedPlayers[0];
    const currentRound = currentGame.rounds[currentGame.currentRoundIndex];
    
    if (!currentPlayer || !currentRound) return;

    // Reset if current round is empty (new turn just started)
    const isNewTurn = currentRound.playerScores[currentPlayer.id] === undefined;

    if (isNewTurn) {
      // Clear countdown and pending score when new turn starts
      if (countdownTimerRef.current) {
        clearTimeout(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
      setCountdown(null);
      setProgress(0);
      pendingScoreRef.current = null;
      setPreviewData(null);
    }
  }, [currentGame?.currentPlayerIndex, currentGame?.currentRoundIndex, currentGame?.isGameFinished, currentGame?.players]);

  useEffect(() => {
    if (!currentGame) return;
    const sortedPlayers = [...currentGame.players].sort((a, b) => {
      if (a.orderIndex !== b.orderIndex) {
        return a.orderIndex - b.orderIndex;
      }
      return a.id - b.id;
    });
    if (sortedPlayers.length <= 6) return;
    const currentPlayer = sortedPlayers[currentGame.currentPlayerIndex] || sortedPlayers[0];
    if (!currentPlayer) return;
    const currentPlayerHeader = playerHeaderRefs.current[currentPlayer.id];
    if (currentPlayerHeader) {
      currentPlayerHeader.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest",
      });
    }
  }, [currentGame?.currentPlayerIndex, currentGame?.currentRoundIndex, currentGame?.players]);


  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (countdownTimerRef.current) {
        clearTimeout(countdownTimerRef.current);
      }
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
    };
  }, []);

  if (isLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (!currentGame) {
    return null;
  }

  // Always sort players by orderIndex to ensure correct order (same as store)
  const sortedPlayers = [...currentGame.players].sort((a, b) => {
    if (a.orderIndex !== b.orderIndex) {
      return a.orderIndex - b.orderIndex;
    }
    return a.id - b.id;
  });

  const playerCount = sortedPlayers.length;
  const isCompactPlayerGrid = playerCount > 2;
  const playerGridColumns = getPlayerGridColumns(playerCount);
  const playerGridRows = Math.ceil(playerCount / playerGridColumns);
  const hasScrollablePlayers = playerCount > 6;

  // Use the store's currentPlayerIndex directly on the sorted array
  // The store maintains players sorted by orderIndex, so the index should match
  const currentPlayer = sortedPlayers[currentGame.currentPlayerIndex] || sortedPlayers[0];
  const currentRound = currentGame.rounds[currentGame.currentRoundIndex];

  if (!currentPlayer || !currentRound) {
    return null;
  }

  const calculatePoints = (
    data: { hits?: number; points?: number; totalScore?: number },
    playerId: number,
    roundIndex: number
  ): { currentScore: number; pointsGained: number; newScore: number; isHalved: boolean } => {
    if (!currentGame) {
      return { currentScore: 0, pointsGained: 0, newScore: 0, isHalved: false };
    }

    // Calculate current total score from all previous rounds
    let currentTotalScore = 0;
    for (let i = 0; i < roundIndex; i++) {
      const prevRound = currentGame.rounds[i];
      const prevScore = prevRound.playerScores[playerId];
      if (prevScore) {
        currentTotalScore = prevScore.score;
      }
    }

    const currentRound = currentGame.rounds[roundIndex];
    if (!currentRound) {
      return { currentScore: currentTotalScore, pointsGained: 0, newScore: currentTotalScore, isHalved: false };
    }
    let roundScore = 0;
    let pointsGained = 0;
    let isHalved = false;
    const roundType = currentRound.roundType;

    if (roundType === "number" || roundType === "bull") {
      const hits = data.hits || 0;
      if (hits === 0) {
        isHalved = true;
        roundScore = Math.floor(currentTotalScore / 2);
        pointsGained = Math.abs(roundScore - currentTotalScore);
      } else {
        const targetValue =
          typeof currentRound.target === "number"
            ? currentRound.target
            : currentRound.target === "Bull"
            ? 25
            : 0;
        pointsGained = hits * targetValue;
        roundScore = currentTotalScore + pointsGained;
      }
    } else if (roundType === "scoring" || roundType === "double" || roundType === "treble") {
      const points = data.points || 0;
      if (points === 0) {
        isHalved = true;
        roundScore = Math.floor(currentTotalScore / 2);
        pointsGained = Math.abs(roundScore - currentTotalScore);
      } else {
        pointsGained = points;
        roundScore = currentTotalScore + pointsGained;
      }
    } else if (roundType === "target-score") {
      const totalScore = data.totalScore || 0;
      if (totalScore === 41) {
        pointsGained = 41;
        roundScore = currentTotalScore + 41;
      } else {
        isHalved = true;
        roundScore = Math.floor(currentTotalScore / 2);
        pointsGained = Math.abs(roundScore - currentTotalScore);
      }
    }

    return {
      currentScore: currentTotalScore,
      pointsGained,
      newScore: roundScore,
      isHalved,
    };
  };

  const handleScore = (data: { hits?: number; points?: number; totalScore?: number }) => {
    if (!currentGame || currentGame.isGameFinished) return;
    
    // Use the currentPlayer we already determined (from sorted array)
    // This ensures we're using the correct player even if array order changed
    if (!currentPlayer) return;
    
    // Calculate preview
    const preview = calculatePoints(
      data,
      currentPlayer.id,
      currentGame.currentRoundIndex
    );
    
    // Show preview immediately
    setPreviewData(preview);
    
    // Store pending score data
    pendingScoreRef.current = {
      playerId: currentPlayer.id,
      roundIndex: currentGame.currentRoundIndex,
      data,
    };
    
    // Start countdown
    const durationMs = countdownDuration * 1000;
    setCountdown(countdownDuration);
    setProgress(0);
    progressStartTimeRef.current = Date.now();
    
    // Clear any existing timers
    if (countdownTimerRef.current) {
      clearTimeout(countdownTimerRef.current);
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
    }
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }
    
    // Update countdown every second
    countdownIntervalRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev === null || prev <= 1) {
          if (countdownIntervalRef.current) {
            clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
          }
          return null;
        }
        return prev - 1;
      });
    }, 1000) as unknown as number;
    
    if (!performanceMode) {
      progressIntervalRef.current = setInterval(() => {
        const elapsed = Date.now() - progressStartTimeRef.current;
        const newProgress = Math.min((elapsed / durationMs) * 100, 100);
        setProgress(newProgress);

        if (newProgress >= 100) {
          if (progressIntervalRef.current) {
            clearInterval(progressIntervalRef.current);
            progressIntervalRef.current = null;
          }
        }
      }, 50) as unknown as number;
    }
    
    // Record score after countdown completes
    countdownTimerRef.current = setTimeout(() => {
      if (pendingScoreRef.current) {
        recordRoundScore(
          pendingScoreRef.current.playerId,
          pendingScoreRef.current.roundIndex,
          pendingScoreRef.current.data
        );
        pendingScoreRef.current = null;
      }
      setCountdown(null);
      setProgress(0);
      setPreviewData(null);
      
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
        progressIntervalRef.current = null;
      }
    }, durationMs) as unknown as number;
  };

  const handleCancelCountdown = () => {
    // Clear countdown and pending score
    if (countdownTimerRef.current) {
      clearTimeout(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
    setCountdown(null);
    setProgress(0);
    pendingScoreRef.current = null;
    setPreviewData(null);
  };

  const handleUndo = () => {
    if (!currentGame) return;
    
    // Clear countdown and pending score
    if (countdownTimerRef.current) {
      clearTimeout(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
    setCountdown(null);
    setProgress(0);
    pendingScoreRef.current = null;
    
    undoLastScore();
    setPreviewData(null);
  };

  const handleLeaveGame = () => {
    endGame();
    setLeaveDialogOpen(false);
    navigate("/halveit");
  };

  const handleSaveAndLeave = () => {
    setLeaveDialogOpen(false);
    navigate("/");
  };

  const handleCancelLeave = () => {
    setLeaveDialogOpen(false);
  };

  const handlePlayAgain = () => {
    if (currentGame?.players && currentGame.players.length > 0) {
      endGame();
      setTimeout(() => {
        navigate("/halveit");
      }, 100);
    } else {
      endGame();
      navigate("/halveit");
    }
  };

  const handleReturnToSetup = () => {
    endGame();
    setDialogOpen(false);
    navigate("/halveit");
  };

  const winner = currentGame.players.reduce((prev, current) =>
    prev.totalScore > current.totalScore ? prev : current
  );

  const isCountdownActive = countdown !== null && countdown > 0;

  const renderInput = () => {
    if (currentRound.roundType === "number" || currentRound.roundType === "bull") {
      return (
        <HitCounterInput
          target={currentRound.target || ""}
          onSubmit={(hits) => handleScore({ hits })}
          previewData={previewData}
          disabled={isCountdownActive}
        />
      );
    } else if (currentRound.roundType === "target-score") {
      return (
        <TargetScoreInput
          targetScore={typeof currentRound.target === "number" ? currentRound.target : 41}
          onSubmit={(totalScore) => handleScore({ totalScore })}
          previewData={previewData}
          disabled={isCountdownActive}
        />
      );
    } else {
      return (
        <PointsInput
          roundType={currentRound.roundType as "scoring" | "double" | "treble"}
          onSubmit={(points) => handleScore({ points })}
          previewData={previewData}
          disabled={isCountdownActive}
        />
      );
    }
  };

  const getRoundLabelForRound = (round: HalveItRound) => {
    if (round.roundType === "number" || round.roundType === "bull") {
      return `Round ${round.roundNumber}: ${round.target}`;
    }
    if (round.roundType === "target-score") {
      return `Round ${round.roundNumber}: Target Score ${round.target}`;
    }
    const typeLabel =
      round.roundType === "scoring"
        ? "Scoring"
        : round.roundType === "double"
        ? "Double"
        : "Treble";
    return `Round ${round.roundNumber}: ${typeLabel}`;
  };

  const nextRound =
    currentGame.currentRoundIndex < currentGame.rounds.length - 1
      ? currentGame.rounds[currentGame.currentRoundIndex + 1]
      : null;

  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      {/* Game Summary Dialog */}
      <Dialog
        open={dialogOpen}
        maxWidth="sm"
        fullWidth
        onClose={() => {}}
      >
        <DialogTitle sx={{ display: "flex", alignItems: "center" }}>
          <EmojiEvents color="primary" sx={{ mr: 1 }} />
          Game Finished
        </DialogTitle>
        <DialogContent>
          {winner && (
            <Typography variant="h5" color="primary" gutterBottom>
              {winner.name} won!
            </Typography>
          )}

          <Typography variant="subtitle1" gutterBottom>
            Final Scores
          </Typography>
          <Divider sx={{ mb: 2 }} />

          <List>
            {currentGame.players
              .sort((a, b) => b.totalScore - a.totalScore)
              .map((player) => (
                <ListItem
                  key={player.id}
                  sx={{
                    mb: 1,
                    backgroundColor:
                      player.id === winner.id
                        ? (theme) => alpha(theme.palette.primary.main, 0.1)
                        : "transparent",
                    borderRadius: 1,
                  }}
                >
                  <ListItemText
                    primary={player.name}
                    secondary={
                      <Typography variant="body2" component="span">
                        Score: {player.totalScore}
                      </Typography>
                    }
                  />
                </ListItem>
              ))}
          </List>
        </DialogContent>
        <DialogActions>
          <VibrationButton onClick={handleReturnToSetup} vibrationPattern={50}>
            Return to Setup
          </VibrationButton>
          <VibrationButton
            onClick={handlePlayAgain}
            variant="contained"
            color="primary"
            vibrationPattern={100}
          >
            Play Again
          </VibrationButton>
        </DialogActions>
      </Dialog>

      <LeaveGameDialog
        open={leaveDialogOpen}
        onCancel={handleCancelLeave}
        onSaveAndLeave={handleSaveAndLeave}
        onDelete={handleLeaveGame}
      />

      {/* Main Game Interface */}
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          overflow: "hidden",
        }}
      >
        {/* Top Bar - Header with Round Info and Player Names */}
        <Paper
          sx={{
            p: isCompactPlayerGrid ? 0.75 : 1,
            borderRadius: 0,
            borderBottom: 1,
            borderColor: "divider",
            height: isCompactPlayerGrid
              ? playerGridRows >= 3
                ? "34%"
                : "28%"
              : "auto",
            minHeight: isCompactPlayerGrid ? 140 : undefined,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            gap: 0.5,
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: "row",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 1.5,
              flexShrink: 0,
            }}
          >
            <Typography
              variant="h5"
              fontWeight="bold"
              sx={{
                fontSize: { xs: "1.05rem", sm: "1.4rem" },
                textAlign: "left",
                flex: "1 1 0",
                minWidth: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {getRoundLabelForRound(currentRound)}
            </Typography>
            <Box
              sx={{
                flex: "1 1 0",
                minWidth: 0,
                textAlign: "right",
              }}
            >
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{
                  display: "block",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  mb: 0.25,
                }}
              >
                Next round
              </Typography>
              <Typography
                variant="h5"
                fontWeight="bold"
                sx={{
                  fontSize: { xs: "0.95rem", sm: "1.25rem" },
                  lineHeight: 1.25,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  color: nextRound ? "text.primary" : "text.secondary",
                }}
              >
                {nextRound
                  ? getRoundLabelForRound(nextRound)
                  : "Final round"}
              </Typography>
            </Box>
          </Box>

          {/* Player Headers — equal grid cells for precise multi-player sizing */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: `repeat(${playerGridColumns}, minmax(0, 1fr))`,
              gridTemplateRows: isCompactPlayerGrid
                ? `repeat(${playerGridRows}, minmax(0, 1fr))`
                : "auto",
              gap: isCompactPlayerGrid ? 0.5 : 0.75,
              flex: 1,
              minHeight: 0,
              overflowY: hasScrollablePlayers ? "auto" : "hidden",
              alignContent: "stretch",
            }}
          >
            {sortedPlayers.map((player) => {
              const isCurrentPlayer = player.id === currentPlayer.id;
              const playerColor =
                player.id % 2 === 0
                  ? theme.palette.primary.main
                  : theme.palette.secondary.main;
              const nameFontSize = !isCompactPlayerGrid
                ? { xs: "1.4rem", sm: "1.65rem" }
                : playerCount <= 4
                ? { xs: "0.95rem", sm: "1.15rem" }
                : { xs: "0.8rem", sm: "0.95rem" };
              const scoreMaxSize = !isCompactPlayerGrid
                ? "3.25rem"
                : playerCount <= 4
                ? "2.1rem"
                : playerCount <= 6
                ? "1.75rem"
                : "1.45rem";

              return (
                <Box
                  key={player.id}
                  ref={(element) => {
                    playerHeaderRefs.current[player.id] =
                      element as HTMLDivElement | null;
                  }}
                  sx={{
                    minWidth: 0,
                    minHeight: 0,
                    backgroundColor: isCurrentPlayer
                      ? alpha(playerColor, 0.12)
                      : alpha(theme.palette.background.paper, 0.5),
                    borderRadius: 1.5,
                    px: isCompactPlayerGrid ? 0.5 : 1,
                    py: isCompactPlayerGrid ? 0.4 : 1,
                    textAlign: "center",
                    border: `2px solid ${
                      isCurrentPlayer
                        ? playerColor
                        : alpha(theme.palette.divider, 0.55)
                    }`,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    alignItems: "center",
                    gap: 0.15,
                    overflow: "hidden",
                    containerType: "inline-size",
                    transition:
                      "border-color 0.2s ease, background-color 0.2s ease",
                  }}
                >
                  <Typography
                    variant="subtitle1"
                    sx={{
                      fontWeight: isCurrentPlayer ? 700 : 600,
                      lineHeight: 1.15,
                      fontSize: nameFontSize,
                      maxWidth: "100%",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {player.name}
                  </Typography>
                  <Typography
                    component="div"
                    sx={{
                      fontWeight: 800,
                      color: theme.palette.info.main,
                      fontSize: isCompactPlayerGrid
                        ? fitScoreFontSize(player.totalScore, scoreMaxSize)
                        : { xs: "2.65rem", sm: scoreMaxSize },
                      lineHeight: 1.1,
                      width: "100%",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    <CountUp
                      to={player.totalScore}
                      duration={0.5}
                      delay={0}
                      animateOnChange={true}
                      startWhen={true}
                    />
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </Paper>

        {/* Input Area */}
        <Box
          sx={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            p: 0,
          }}
        >
          {renderInput()}
        </Box>

        {/* Bottom Action Bar */}
        <Paper
          sx={{
            p: 2,
            borderRadius: 0,
            borderTop: 1,
            borderColor: "divider",
            display: "flex",
            flexDirection: "column",
            gap: 1,
            position: "relative",
          }}
        >
          {/* Progress Bar */}
          {countdown !== null && countdown > 0 && (
            <Box sx={{ width: "100%", mb: 1 }}>
              {performanceMode ? (
                <Typography variant="caption" sx={{ display: "block", textAlign: "center" }}>
                  Submitting in {countdown}s
                </Typography>
              ) : (
                <LinearProgress
                  variant="determinate"
                  value={progress}
                  sx={{
                    height: 6,
                    borderRadius: 1,
                  }}
                />
              )}
            </Box>
          )}
          
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2 }}>
            <Box sx={{ display: "flex", gap: 1 }}>
              <IconButton 
                {...fastTap<HTMLButtonElement>(handleUndo)}
                color="info" 
                size="small"
                disabled={!currentGame?.lastScore || isCountdownActive}
              >
                <Undo />
              </IconButton>
            </Box>

            <VibrationButton
              variant="contained"
              color="error"
              onClick={handleCancelCountdown}
              disabled={!isCountdownActive}
              startIcon={<Cancel />}
              vibrationPattern={[50, 100, 50]}
            >
              Cancel
            </VibrationButton>

            <Box sx={{ flex: 1 }} />
          </Box>
        </Paper>
      </Box>
    </Box>
  );
};

export default HalveItGame;

