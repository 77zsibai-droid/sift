import { Image } from "expo-image";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api, type Provider } from "@/lib/api";
import { useSettings } from "@/lib/storage";

export default function Settings() {
  const { settings, update } = useSettings();
  const [countryDraft, setCountryDraft] = useState("");
  const [providers, setProviders] = useState<Provider[] | null>(null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setCountryDraft(settings.country);
    setProviders(null);
    api
      .providers(settings.country)
      .then((r) => setProviders(r.providers))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [settings?.country]);

  const shown = useMemo(() => {
    if (!providers || !settings) return [];
    const mine = new Set(settings.myProviders);
    const q = filter.trim().toLowerCase();
    const list = q ? providers.filter((p) => p.name.toLowerCase().includes(q)) : providers;
    // Your services first.
    return [...list.filter((p) => mine.has(p.id)), ...list.filter((p) => !mine.has(p.id))];
  }, [providers, settings, filter]);

  if (!settings) return <ActivityIndicator style={{ marginTop: 40 }} />;

  const toggle = (id: number) => {
    const mine = new Set(settings.myProviders);
    mine.has(id) ? mine.delete(id) : mine.add(id);
    update({ ...settings, myProviders: [...mine] });
  };

  const saveCountry = () => {
    const c = countryDraft.trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(c) && c !== settings.country) update({ ...settings, country: c });
  };

  return (
    <View style={styles.screen}>
      <View style={styles.countryRow}>
        <Text style={styles.label}>Country code</Text>
        <TextInput
          style={styles.country}
          value={countryDraft}
          onChangeText={setCountryDraft}
          onBlur={saveCountry}
          onSubmitEditing={saveCountry}
          autoCapitalize="characters"
          maxLength={2}
        />
        <Text style={styles.hint}>e.g. US, GB, DE</Text>
      </View>
      <TextInput style={styles.filter} value={filter} onChangeText={setFilter} placeholder="Filter services" />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!providers && !error ? <ActivityIndicator style={{ marginTop: 20 }} /> : null}
      <FlatList
        data={shown}
        keyExtractor={(p) => String(p.id)}
        renderItem={({ item }) => {
          const on = settings.myProviders.includes(item.id);
          return (
            <Pressable onPress={() => toggle(item.id)} style={[styles.row, on && styles.rowOn]}>
              {item.logo ? <Image source={item.logo} style={styles.logo} /> : <View style={styles.logo} />}
              <Text style={styles.name}>{item.name}</Text>
              <Text style={[styles.check, on && styles.checkOn]}>{on ? "✓" : ""}</Text>
            </Pressable>
          );
        }}
        ListFooterComponent={
          <Text style={styles.credit}>
            This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming data is provided by
            JustWatch.
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16, backgroundColor: "#fff" },
  countryRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  label: { fontSize: 15, fontWeight: "600" },
  country: { borderWidth: 1, borderColor: "#d1d5db", borderRadius: 8, padding: 8, width: 56, fontSize: 16, textAlign: "center" },
  hint: { color: "#9ca3af" },
  filter: { borderWidth: 1, borderColor: "#d1d5db", borderRadius: 10, padding: 10, fontSize: 16, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 8 },
  rowOn: { backgroundColor: "#f0fdf4" },
  logo: { width: 36, height: 36, borderRadius: 8, backgroundColor: "#f3f4f6" },
  name: { flex: 1, fontSize: 16 },
  check: { width: 24, fontSize: 18, color: "#d1d5db" },
  checkOn: { color: "#16a34a" },
  error: { color: "#b91c1c" },
  credit: { marginTop: 20, marginBottom: 40, fontSize: 12, color: "#9ca3af" },
});
