"use server";

import { getProgress, type ProgressState } from "./store";

export async function getProgressAction(key: string): Promise<ProgressState | null> {
  return getProgress(key);
}
