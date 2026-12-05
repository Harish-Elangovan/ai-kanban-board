import { createContext, useContext } from "react";

export const BoardsContext = createContext(null);

export function useBoards() {
  const ctx = useContext(BoardsContext);
  if (!ctx) throw new Error("useBoards must be used inside <BoardsProvider>");
  return ctx;
}
