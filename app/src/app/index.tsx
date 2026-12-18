import * as Clipboard from "expo-clipboard";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { TitleRow } from "@/components/TitleRow";
import { api } from "@/lib/api";
import { loadHistory, type HistoryItem } from "@/lib/storage";

export default function Home() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      loadHistory().then(setHistory);
    }, []),
  );

  async function go(input: string) {
    const value = input.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api.lookup(value);
      if (result.candidates.length === 0) {
        setError(
          result.guessedTitle
            ? `Couldn't find "${result.guessedTitle}". Try typing the title.`
            : "Couldn't tell which show that is. Try typing the title.",
        );
      } else if (result.candidates.length === 1) {
        const c = result.candidates[0];
        router.push({
          pathname: "/title/[mediaType]/[id]",
          params: { mediaType: c.mediaType, id: String(c.id), shared: result.sharedLink ? JSON.stringify(result.sharedLink) : undefined },
        });
      } else {
        router.push({ pathname: "/pick", params: { data: JSON.stringify(result) } });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function pasteAndGo() {
    const clip = await Clipboard.getStringAsync();
    setText(clip);
    go(clip);
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.label}>Paste a friend's link or type a title</Text>
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder="https://… or Severance"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={() => go(text)}
      />
      <View style={styles.buttons}>
        <Pressable style={[styles.button, styles.primary]} onPress={() => go(text)} disabled={busy}>
          <Text style={styles.primaryText}>Find it</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={pasteAndGo} disabled={busy}>
          <Text style={styles.buttonText}>Paste & find</Text>
        </Pressable>
      </View>
      {busy ? <ActivityIndicator style={{ marginTop: 16 }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Text style={[styles.label, { marginTop: 28 }]}>Recently looked up</Text>
      <FlatList
        data={history}
        keyExtractor={(h) => `${h.mediaType}-${h.id}`}
        ListEmptyComponent={<Text style={styles.empty}>Nothing yet.</Text>}
        renderItem={({ item }) => (
          <TitleRow
            {...item}
            onPress={() =>
              router.push({ pathname: "/title/[mediaType]/[id]", params: { mediaType: item.mediaType, id: String(item.id) } })
            }
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16, backgroundColor: "#fff" },
  label: { fontSize: 15, fontWeight: "600", color: "#374151", marginBottom: 8 },
  input: { borderWidth: 1, borderColor: "#d1d5db", borderRadius: 10, padding: 12, fontSize: 16 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 12 },
  button: { flex: 1, padding: 12, borderRadius: 10, alignItems: "center", borderWidth: 1, borderColor: "#2563eb" },
  buttonText: { color: "#2563eb", fontSize: 16, fontWeight: "600" },
  primary: { backgroundColor: "#2563eb" },
  primaryText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  error: { color: "#b91c1c", marginTop: 12, fontSize: 15 },
  empty: { color: "#9ca3af" },
});
