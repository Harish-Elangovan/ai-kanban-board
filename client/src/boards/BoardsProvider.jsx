import { useCallback, useEffect, useMemo, useState } from "react";
import { api, tokenStore } from "../api";
import { getSocket } from "../api/socket";
import { BoardsContext } from "./useBoards";
import { NewBoardDialog } from "./NewBoardDialog";

export function BoardsProvider({ children }) {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const { boards } = await api.boards.list();
      setBoards(boards);
    } catch {
      /* auth errors are handled globally; keep the last known list otherwise */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Someone added us to (or removed us from) a board.
  useEffect(() => {
    const socket = getSocket(tokenStore.get());
    socket?.on("boards:changed", refresh);
    return () => socket?.off("boards:changed", refresh);
  }, [refresh]);

  const value = useMemo(
    () => ({ boards, loading, refresh, openNewBoard: () => setCreating(true) }),
    [boards, loading, refresh]
  );

  return (
    <BoardsContext.Provider value={value}>
      {children}
      <NewBoardDialog open={creating} onClose={() => setCreating(false)} onCreated={refresh} />
    </BoardsContext.Provider>
  );
}
