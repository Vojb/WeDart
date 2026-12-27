import { createHashRouter, Navigate, Outlet } from "react-router-dom";
import Settings from "./pages/Settings";
import Layout from "./components/Layout";

// Import all page components
import Home from "./pages/Home";
import X01NewGame from "./pages/X01NewGame";
import X01Game from "./pages/X01Game";
import History from "./pages/History";
import OngoingGames from "./pages/OngoingGames";
import Highscore from "./pages/Highscore";
import Players from "./pages/Players";
import PlayerStats from "./pages/PlayerStats";
import Cricket from "./pages/Cricket";
import CricketGame from "./pages/CricketGame";
import HiddenCricket from "./pages/HiddenCricket";
import HiddenCricketGame from "./pages/HiddenCricketGame";
import HalveIt from "./pages/HalveIt";
import HalveItGame from "./pages/HalveItGame";
import Warmup from "./pages/Warmup";
import WarmupGame from "./pages/WarmupGame";
import { Box } from "@mui/material";

// Create a layout route component that applies the layout to all children
const LayoutRoute = () => {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
};

// Create a game layout route that doesn't include the navbar
const GameLayoutRoute = () => {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <Outlet />
    </Box>
  );
};

export const router = createHashRouter([
  {
    path: "/",
    element: <LayoutRoute />,
    children: [
      {
        index: true,
        element: <Home />,
      },
      {
        path: "x01",
        element: <X01NewGame />,
      },
      {
        path: "x01/new",
        element: <X01NewGame />,
      },
      {
        path: "cricket",
        element: <Cricket />,
      },
      {
        path: "hidden-cricket",
        element: <HiddenCricket />,
      },
      {
        path: "halveit",
        element: <HalveIt />,
      },
      {
        path: "warmup",
        element: <Warmup />,
      },
      {
        path: "history",
        element: <History />,
      },
      {
        path: "ongoing",
        element: <OngoingGames />,
      },
      {
        path: "highscore",
        element: <Highscore />,
      },
      {
        path: "players",
        element: <Players />,
      },
      {
        path: "players/:playerId",
        element: <PlayerStats />,
      },
      {
        path: "settings",
        element: <Settings />,
      },
      // Catch-all route
      {
        path: "*",
        element: <Navigate to="/" replace />,
      },
    ],
  },
  {
    path: "/x01/game",
    element: <GameLayoutRoute />,
    children: [
      {
        index: true,
        element: <X01Game />,
      },
      {
        path: ":id",
        element: <X01Game />,
      },
    ],
  },
  {
    path: "/cricket/game",
    element: <GameLayoutRoute />,
    children: [
      {
        index: true,
        element: <CricketGame />,
      },
      {
        path: ":id",
        element: <CricketGame />,
      },
    ],
  },
  {
    path: "/hidden-cricket/game",
    element: <GameLayoutRoute />,
    children: [
      {
        index: true,
        element: <HiddenCricketGame />,
      },
      {
        path: ":id",
        element: <HiddenCricketGame />,
      },
    ],
  },
  {
    path: "/halveit/game",
    element: <GameLayoutRoute />,
    children: [
      {
        index: true,
        element: <HalveItGame />,
      },
      {
        path: ":id",
        element: <HalveItGame />,
      },
    ],
  },
  {
    path: "/warmup/game",
    element: <GameLayoutRoute />,
    children: [
      {
        index: true,
        element: <WarmupGame />,
      },
      {
        path: ":id",
        element: <WarmupGame />,
      },
    ],
  },
]);
