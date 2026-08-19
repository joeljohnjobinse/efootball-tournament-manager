import { useState } from "react";

import Dashboard from "./pages/Dashboard";
import CreateTournament from "./pages/CreateTournament";
import TournamentDetails from "./pages/TournamentDetails";

import type { Tournament } from "./types/tournament";

type Page = "dashboard" | "create" | "details";

function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [selectedTournament, setSelectedTournament] =
    useState<Tournament | null>(null);

  function openTournament(tournament: Tournament) {
    setSelectedTournament(tournament);
    setPage("details");
  }

  function goDashboard() {
    setSelectedTournament(null);
    setPage("dashboard");
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <nav className="border-b border-zinc-800 bg-zinc-950">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <button
            type="button"
            onClick={goDashboard}
            className="text-lg font-black tracking-tight"
          >
            🏆 eFootball Manager
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goDashboard}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                page === "dashboard" || page === "details"
                  ? "bg-white text-black"
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
              }`}
            >
              Dashboard
            </button>

            <button
              type="button"
              onClick={() => setPage("create")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                page === "create"
                  ? "bg-white text-black"
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
              }`}
            >
              New Tournament
            </button>
          </div>
        </div>
      </nav>

      {page === "dashboard" && (
        <Dashboard
          onNewTournament={() => setPage("create")}
          onOpenTournament={openTournament}
        />
      )}

      {page === "create" && <CreateTournament />}

      {page === "details" && selectedTournament && (
        <TournamentDetails
          tournament={selectedTournament}
          onBack={goDashboard}
        />
      )}
    </div>
  );
}

export default App;