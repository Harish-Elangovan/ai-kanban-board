import { useEffect, useRef, useState } from "react";
import { tokenStore } from "../api";
import { getSocket } from "../api/socket";

// Joins the board's realtime room. Calls `onChange(event)` when someone else
// changes the board (or our access to it) and returns who is viewing it now.
export function useBoardRealtime(boardId, onChange) {
  const [viewers, setViewers] = useState([]);
  const handler = useRef(onChange);
  useEffect(() => {
    handler.current = onChange;
  });

  useEffect(() => {
    const socket = getSocket(tokenStore.get());
    if (!socket || !boardId) return;
    let timer;
    const notify = (event) => {
      clearTimeout(timer);
      timer = setTimeout(() => handler.current?.(event), event.deleted ? 0 : 150);
    };

    let joinedBefore = false;
    const join = () => {
      socket.emit("board:join", boardId);
      // Catch up on anything missed while disconnected.
      if (joinedBefore) notify({ boardId, reconnected: true });
      joinedBefore = true;
    };
    const onChanged = (e) => e.boardId === boardId && notify(e);
    const onPresence = (e) => e.boardId === boardId && setViewers(e.users);

    socket.on("connect", join);
    socket.on("board:changed", onChanged);
    socket.on("boards:changed", onChanged);
    socket.on("board:presence", onPresence);
    if (socket.connected) join();

    return () => {
      clearTimeout(timer);
      socket.off("connect", join);
      socket.off("board:changed", onChanged);
      socket.off("boards:changed", onChanged);
      socket.off("board:presence", onPresence);
      socket.emit("board:leave", boardId);
      setViewers([]);
    };
  }, [boardId]);

  return viewers;
}
