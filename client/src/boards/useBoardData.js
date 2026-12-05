import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { api } from "../api";
import { moveTask } from "../lib/ordering";
import { useBoardRealtime } from "./useBoardRealtime";

// Loads a board and exposes mutations that update local state optimistically
// where it matters (drag-and-drop) and from the server response otherwise.
export function useBoardData(boardId) {
  const [state, setState] = useState({ board: null, columns: [], tasks: [], members: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      const data = await api.boards.get(boardId);
      setState(data);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [boardId]);

  useEffect(() => {
    setLoading(true);
    reload();
  }, [reload]);

  const viewers = useBoardRealtime(boardId, (event) => {
    if (event.deleted) {
      toast(`${event.by?.name ?? "Someone"} deleted this board`);
      setState((s) => ({ ...s, board: null }));
      setError("This board was deleted.");
      return;
    }
    reload();
  });

  const patch = (fn) => setState((s) => ({ ...s, ...fn(s) }));
  const fail = (err) => {
    toast.error(err.message);
    reload();
  };

  const actions = {
    setTasks: (tasks) => patch(() => ({ tasks })),

    async createTask(data) {
      const { task } = await api.tasks.create(boardId, data);
      patch((s) => ({ tasks: [...s.tasks, task] }));
      return task;
    },
    async addTasks(column_id, tasks) {
      const { tasks: created } = await api.tasks.bulkCreate(boardId, { column_id, tasks });
      patch((s) => ({ tasks: [...s.tasks, ...created] }));
    },
    async updateTask(taskId, data) {
      const { task } = await api.tasks.update(boardId, taskId, data);
      patch((s) => ({ tasks: s.tasks.map((t) => (t.id === taskId ? task : t)) }));
      return task;
    },
    async deleteTask(taskId) {
      await api.tasks.remove(boardId, taskId);
      await reload();
    },
    moveTask(taskId, columnId, position) {
      patch((s) => ({ tasks: moveTask(s.tasks, taskId, columnId, position) }));
      api.tasks.move(boardId, taskId, { column_id: columnId, position }).catch(fail);
    },

    async addColumn(name) {
      const { column } = await api.columns.create(boardId, { name });
      patch((s) => ({ columns: [...s.columns, column] }));
    },
    async renameColumn(columnId, name) {
      const { column } = await api.columns.update(boardId, columnId, { name });
      patch((s) => ({ columns: s.columns.map((c) => (c.id === columnId ? column : c)) }));
    },
    async deleteColumn(columnId) {
      await api.columns.remove(boardId, columnId);
      await reload();
    },

    async updateBoard(data) {
      const { board } = await api.boards.update(boardId, data);
      patch(() => ({ board }));
    },
    reload,
  };

  return { ...state, loading, error, actions, viewers };
}
