import {
  Box,
  Paper,
  Typography,
  FormControlLabel,
  Switch,
  Chip,
  Card,
  CardContent,
  Stack,
  Divider,
  Button,
  TextField,
  InputAdornment,
  IconButton,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stepper,
  Step,
  StepLabel,
} from "@mui/material";
import { Add as AddIcon, Remove as RemoveIcon } from "@mui/icons-material";
import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useStore } from "../store/useStore";
import { useX01Store } from "../store/useX01Store";
import React from "react";
import VibrationButton from "../components/VibrationButton";
import PlayerSelector from "../components/PlayerSelector";
import { GAME_PATHS, gameUrl } from "../utils/gameSession";

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`game-setup-tabpanel-${index}`}
      aria-labelledby={`game-setup-tab-${index}`}
      {...other}
      style={{
        height: "100%",
        display: value !== index ? "none" : "flex",
        flexDirection: "column",
        flex: 1,
        minHeight: 0,
      }}
    >
      {value === index && (
        <Box
          sx={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            py: 2,
            minHeight: 0,
          }}
        >
          {children}
        </Box>
      )}
    </div>
  );
}

const X01NewGame: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { players } = useStore();
  const { gameSettings, updateGameSettings, startGame, setPlayers } =
    useX01Store();
  const [gameType, setGameType] = useState("501");
  const [selectedPlayers, setSelectedPlayers] = useState<string[]>([]);
  const [tabValue, setTabValue] = useState(0);
  const [customValue, setCustomValue] = useState<string>("");
  const [isCustom, setIsCustom] = useState(false);
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [numberOfLegs, setNumberOfLegs] = useState(gameSettings.defaultLegs);
  // With exactly two players the clean 2-player view is the default.
  const [cleanMode, setCleanMode] = useState(true);

  // Update X01Store with players from main store
  useEffect(() => {
    setPlayers(players);
  }, [players, setPlayers]);

  // Load saved preferences
  useEffect(() => {
    if (!isCustom) {
      setGameType(gameSettings.defaultGameType);
    } else if (gameSettings.lastCustomGameType) {
      // Load last custom game type if available
      setCustomValue(gameSettings.lastCustomGameType);
      setGameType(gameSettings.lastCustomGameType);
    }
    setNumberOfLegs(gameSettings.defaultLegs);
  }, [gameSettings, isCustom]);

  // Save preferences when they change
  useEffect(() => {
    if (!isCustom) {
      const nextDefaultGameType = gameType as "301" | "501" | "701";
      if (gameSettings.defaultGameType !== nextDefaultGameType) {
        updateGameSettings({
          defaultGameType: nextDefaultGameType,
        });
      }
    } else if (customValue) {
      // Save custom game type
      if (gameSettings.lastCustomGameType !== customValue) {
        updateGameSettings({
          lastCustomGameType: customValue,
        });
      }
    }

    if (gameSettings.defaultLegs !== numberOfLegs) {
      updateGameSettings({ defaultLegs: numberOfLegs });
    }
  }, [
    gameType,
    numberOfLegs,
    isCustom,
    customValue,
    updateGameSettings,
    gameSettings.defaultGameType,
    gameSettings.defaultLegs,
    gameSettings.lastCustomGameType,
  ]);

  // Handle back button navigation
  useEffect(() => {
    // Save the current history state
    const handleBackButton = (e: PopStateEvent) => {
      // Prevent the default back navigation
      e.preventDefault();
      // Show the confirmation dialog
      setShowExitDialog(true);
    };

    // Add event listener for popstate (back button)
    window.addEventListener("popstate", handleBackButton);

    // Push a new state to the history to enable popstate detection
    window.history.pushState({ page: "x01-new-game" }, "", window.location.href);

    // Cleanup
    return () => {
      window.removeEventListener("popstate", handleBackButton);
    };
  }, [location.pathname]);

  const handlePlayersChange = (selectedIds: number[]) => {
    // Maintain the order of selection by using the array as is
    setSelectedPlayers(selectedIds.map((id) => id.toString()));
  };

  const handleCustomValueChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const value = event.target.value;
    // Only allow numeric input
    if (/^\d*$/.test(value)) {
      setCustomValue(value);
      if (value) {
        setGameType(value);
      } else {
        setGameType("501"); // Default back to 501 if custom value is cleared
      }
    }
  };

  const selectGameType = (type: string) => {
    setGameType(type);
    setIsCustom(type === "custom");
    if (type !== "custom") {
      setCustomValue("");
    } else if (gameSettings.lastCustomGameType) {
      // Load last custom game type if available
      setCustomValue(gameSettings.lastCustomGameType);
      setGameType(gameSettings.lastCustomGameType);
    }
  };

  const handleStartGame = () => {
    // Use the custom value if it's set, otherwise use the selected game type
    const finalGameType = isCustom && customValue ? customValue : gameType;

    // Convert strings back to numbers while maintaining order
    const orderedPlayerIds = selectedPlayers.map((id) => parseInt(id));

    // Start game with ordered player IDs and number of legs; Clean mode only for 2 players
    const viewMode = selectedPlayers.length === 2 && cleanMode ? "clean" : "standard";
    const gameId = startGame(finalGameType, orderedPlayerIds, numberOfLegs, 0, viewMode);
    navigate(gameUrl(GAME_PATHS.x01, gameId));
  };

  const handleExitConfirm = () => {
    setShowExitDialog(false);
    // Navigate back to the previous page
    navigate(-1);
  };

  const handleExitCancel = () => {
    setShowExitDialog(false);
    // Push state again to maintain our back button trap
    window.history.pushState({ page: "x01-new-game" }, "", window.location.href);
  };

  const gameTypeOptions = [
    { value: "301", label: "301" },
    { value: "501", label: "501" },
    { value: "701", label: "701" },
    { value: "custom", label: "Custom" },
  ];

  return (
    <Box sx={{ p: 1, height: "100%" }}>
      <Paper
        sx={{
          p: 2,
          height: "100%",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <Typography variant="h5" gutterBottom sx={{ mb: 2 }}>
          New X01 Game
        </Typography>

        <Stepper
          activeStep={tabValue}
          alternativeLabel
          orientation="horizontal"
          sx={{
            mb: 2,
            "& .MuiStepLabel-label": {
              fontSize: { xs: "0.8rem", sm: "0.875rem" },
            },
          }}
        >
          <Step>
            <StepLabel>Game Settings</StepLabel>
          </Step>
          <Step>
            <StepLabel>Select Players</StepLabel>
          </Step>
          <Step>
            <StepLabel>Play Game</StepLabel>
          </Step>
        </Stepper>

        <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
          <TabPanel value={tabValue} index={0}>
            <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
              <Box sx={{ flex: 1, overflow: "auto", minHeight: 0 }}>
                <Card variant="outlined" sx={{ mb: 3 }}>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Game Type
                    </Typography>
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{ mb: 2, flexWrap: "wrap" }}
                    >
                      {gameTypeOptions.map((option) => (
                        <Chip
                          key={option.value}
                          label={option.label}
                          onClick={() => selectGameType(option.value)}
                          color={
                            (isCustom && option.value === "custom") ||
                            (!isCustom && gameType === option.value)
                              ? "primary"
                              : "default"
                          }
                          variant={
                            (isCustom && option.value === "custom") ||
                            (!isCustom && gameType === option.value)
                              ? "filled"
                              : "outlined"
                          }
                          sx={{ mb: 1 }}
                        />
                      ))}
                    </Stack>

                    {isCustom && (
                      <TextField
                        fullWidth
                        label="Custom X01 Value"
                        variant="outlined"
                        value={customValue}
                        onChange={handleCustomValueChange}
                        placeholder="Enter a custom value"
                        sx={{ mb: 2 }}
                        InputProps={{
                          endAdornment: (
                            <InputAdornment position="end">01</InputAdornment>
                          ),
                        }}
                        helperText="Enter a number (e.g. 301, 501, 701, 901, etc.)"
                      />
                    )}

                    <Divider sx={{ my: 2 }} />

                    <Typography variant="h6" gutterBottom>
                      Game Rules
                    </Typography>
                    <Stack spacing={2}>
                      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0, mb: 2 }}>
                        <IconButton
                          aria-label="Decrease legs"
                          onClick={() =>
                            setNumberOfLegs((prev) => Math.max(1, prev - 1))
                          }
                          disabled={numberOfLegs <= 1}
                          sx={{ mt: 1 }}
                        >
                          <RemoveIcon />
                        </IconButton>
                        <TextField
                          fullWidth
                          label="Best of Legs"
                          type="number"
                          value={numberOfLegs}
                          onChange={(e) => {
                            const value = parseInt(e.target.value);
                            if (value > 0) {
                              setNumberOfLegs(value);
                            }
                          }}
                          inputProps={{ min: 1 }}
                          sx={{ flex: 1, "& .MuiInputBase-root": { borderRadius: 0 } }}
                        />
                        <IconButton
                          aria-label="Increase legs"
                          onClick={() => setNumberOfLegs((prev) => prev + 1)}
                          sx={{ mt: 1 }}
                        >
                          <AddIcon />
                        </IconButton>
                      </Box>

                      <FormControlLabel
                        control={
                          <Switch
                            checked={gameSettings.isDoubleOut}
                            onChange={(e) =>
                              updateGameSettings({
                                isDoubleOut: e.target.checked,
                              })
                            }
                          />
                        }
                        label="Double Out"
                      />

                      <FormControlLabel
                        control={
                          <Switch
                            checked={gameSettings.isDoubleIn}
                            onChange={(e) =>
                              updateGameSettings({
                                isDoubleIn: e.target.checked,
                              })
                            }
                          />
                        }
                        label="Double In"
                      />
                    </Stack>
                  </CardContent>
                </Card>
              </Box>

              <Button
                variant="outlined"
                fullWidth
                onClick={() => setTabValue(1)}
                sx={{ mt: 1 }}
              >
                Next: Select Players
              </Button>
            </Box>
          </TabPanel>

          <TabPanel value={tabValue} index={1}>
            <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
              <Typography variant="h6" gutterBottom>
                Select Players
              </Typography>

              <Box sx={{ flex: 1, overflow: "auto", minHeight: 0 }}>
                <PlayerSelector
                  players={players}
                  selectedPlayerIds={selectedPlayers.map((id) => parseInt(id))}
                  onSelectionChange={handlePlayersChange}
                  minPlayers={1}
                  maxPlayers={4}
                />
                {selectedPlayers.length === 2 && (
                  <FormControlLabel
                    control={
                      <Switch
                        checked={cleanMode}
                        onChange={(e) => setCleanMode(e.target.checked)}
                      />
                    }
                    label="Clean mode (simple 2-player view)"
                    sx={{ mt: 2, display: "block" }}
                  />
                )}
              </Box>

            <Box sx={{ mt: 3, display: "flex", gap: 1 }}>
              <Button
                variant="outlined"
                onClick={() => setTabValue(0)}
                sx={{ flex: 1 }}
              >
                Back to Game Settings
              </Button>

              <VibrationButton
                variant="contained"
                size="large"
                onClick={handleStartGame}
                disabled={
                  selectedPlayers.length === 0 || (isCustom && !customValue)
                }
                vibrationPattern={100}
                sx={{ flex: 1 }}
              >
                Start Game
              </VibrationButton>
            </Box>
            </Box>
          </TabPanel>
        </Box>
      </Paper>

      {/* Exit Confirmation Dialog */}
      <Dialog
        open={showExitDialog}
        onClose={handleExitCancel}
        aria-labelledby="exit-dialog-title"
        aria-describedby="exit-dialog-description"
      >
        <DialogTitle id="exit-dialog-title">Leave Game Setup?</DialogTitle>
        <DialogContent>
          <DialogContentText id="exit-dialog-description">
            Are you sure you want to leave? Your game setup progress will be
            lost.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleExitCancel} color="primary">
            Cancel
          </Button>
          <Button onClick={handleExitConfirm} color="error" autoFocus>
            Leave
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default X01NewGame;
