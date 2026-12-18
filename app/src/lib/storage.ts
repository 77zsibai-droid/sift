import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import type { MediaType } from "./api";

export interface Settings {
  country: string;
  /** TMDB provider ids of the services you pay for. */
  myProviders: number[];
}

export interface HistoryItem {
  mediaType: MediaType;
  id: number;
  title: string;
  year?: number;
  poster?: string;
  at: number;
}

const SETTINGS_KEY = "settings.v1";
const HISTORY_KEY = "history.v1";
const DEFAULT_SETTINGS: Settings = { country: "US", myProviders: [] };

async function read<T>(key: string, fallback: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export async function loadSettings(): Promise<Settings> {
  return read(SETTINGS_KEY, DEFAULT_SETTINGS);
}

export async function saveSettings(s: Settings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const reload = useCallback(() => {
    loadSettings().then(setSettings);
  }, []);
  useEffect(reload, [reload]);
  const update = useCallback(async (next: Settings) => {
    setSettings(next);
    await saveSettings(next);
  }, []);
  return { settings, update, reload };
}

export async function loadHistory(): Promise<HistoryItem[]> {
  const raw = await AsyncStorage.getItem(HISTORY_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as HistoryItem[];
  } catch {
    return [];
  }
}

export async function addToHistory(item: Omit<HistoryItem, "at">): Promise<void> {
  const list = await loadHistory();
  const rest = list.filter((h) => !(h.mediaType === item.mediaType && h.id === item.id));
  const next = [{ ...item, at: Date.now() }, ...rest].slice(0, 100);
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
}
