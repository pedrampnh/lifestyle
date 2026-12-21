import { createContext, useContext } from "react";
import type { CollKey } from "@/lib/store";

export type EditorTarget = { type: CollKey | "purchase" | "quick" | "alerts"; id?: string; date?: string };
export const EditorContext = createContext<(target: EditorTarget) => void>(() => {});
export const useEditor = () => useContext(EditorContext);