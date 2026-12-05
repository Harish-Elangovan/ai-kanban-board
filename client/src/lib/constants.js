export const PRIORITIES = ["low", "medium", "high", "urgent"];

export const BOARD_COLORS = ["#4f46e5", "#0891b2", "#059669", "#d97706", "#db2777", "#7c3aed"];

export const ROLES = ["owner", "admin", "member"];

export const canManage = (role) => role === "owner" || role === "admin";
