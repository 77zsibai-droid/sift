import { Image } from "expo-image";
import { Link, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api, type Availability, type MediaType, type Provider, type ServiceId, type Title } from "@/lib/api";
import { linkFor, openLink } from "@/lib/open";
import { addToHistory, useSettings } from "@/lib/storage";

export default function TitleScreen() {
  const params = useLocalSearchParams<{ mediaType: MediaType; id: string; shared?: string }>();
  const sharedLink: { service: ServiceId; url: string } | undefined = params.shared ? JSON.parse(params.shared) : undefined;
  const { settings } = useSettings();
  const [data, setData] = useState<{ title: Title; availability: Availability } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    api
      .title(params.mediaType, Number(params.id), settings.country)
      .then((d) => {
        setData(d);
        addToHistory({ mediaType: d.title.mediaType, id: d.title.id, title: d.title.title, year: d.title.year, poster: d.title.poster });
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [params.mediaType, params.id, settings]);

  if (error) return <Text style={styles.error}>{error}</Text>;
  if (!data || !settings) return <ActivityIndicator style={{ marginTop: 40 }} />;

  const { title, availability: a } = data;
  const mine = new Set(settings.myProviders);
  const streaming = [...a.flatrate, ...a.free, ...a.ads];
  const yours = dedupe(streaming.filter((p) => mine.has(p.id)));
  const freeOthers = dedupe([...a.free, ...a.ads].filter((p) => !mine.has(p.id)));
  const otherSubs = dedupe(a.flatrate.filter((p) => !mine.has(p.id)));
  const rentBuy = dedupe([...a.rent, ...a.buy]);

  const open = (p: Provider) => {
    const url = linkFor({ providerName: p.name, title: title.title, tmdbLink: a.link, sharedLink });
    if (url) openLink(url);
  };

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: title.title }} />
      <View style={styles.header}>
        {title.poster ? <Image source={title.poster} style={styles.poster} /> : null}
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title.title}</Text>
          <Text style={styles.meta}>
            {title.mediaType === "tv" ? "Series" : "Movie"}
            {title.year ? ` · ${title.year}` : ""} · {settings.country}
          </Text>
        </View>
      </View>

      {settings.myProviders.length === 0 ? (
        <Link href="/settings" style={styles.notice}>
          Pick the services you pay for, so they show first. Tap here.
        </Link>
      ) : null}

      <Section label="On your services" providers={yours} onPress={open} highlight
        empty={settings.myProviders.length ? "Not on any of your services here." : undefined} />
      <Section label="Free" providers={freeOthers} onPress={open} />
      <Section label="Other subscriptions" providers={otherSubs} onPress={open} />
      <Section label="Rent or buy" providers={rentBuy} onPress={open} />

      {streaming.length + rentBuy.length === 0 ? (
        <Text style={styles.meta}>No streaming offers found in {settings.country}.</Text>
      ) : null}

      {title.overview ? <Text style={styles.overview}>{title.overview}</Text> : null}
      <Text style={styles.credit}>Where-to-watch data by JustWatch, via TMDB.</Text>
    </ScrollView>
  );
}

function dedupe(ps: Provider[]): Provider[] {
  const seen = new Set<number>();
  return ps.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
}

function Section(props: {
  label: string;
  providers: Provider[];
  onPress: (p: Provider) => void;
  highlight?: boolean;
  empty?: string;
}) {
  if (props.providers.length === 0 && !props.empty) return null;
  return (
    <View style={{ marginTop: 20 }}>
      <Text style={styles.section}>{props.label}</Text>
      {props.providers.length === 0 ? <Text style={styles.meta}>{props.empty}</Text> : null}
      {props.providers.map((p) => (
        <Pressable
          key={p.id}
          onPress={() => props.onPress(p)}
          style={({ pressed }) => [styles.provider, props.highlight && styles.providerMine, pressed && { opacity: 0.6 }]}
        >
          {p.logo ? <Image source={p.logo} style={styles.logo} /> : null}
          <Text style={styles.providerName}>{p.name}</Text>
          <Text style={styles.play}>{props.highlight ? "Play ›" : "Open ›"}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, backgroundColor: "#fff", flexGrow: 1 },
  header: { flexDirection: "row", gap: 14, alignItems: "center" },
  poster: { width: 90, height: 135, borderRadius: 8 },
  title: { fontSize: 22, fontWeight: "700" },
  meta: { fontSize: 14, color: "#6b7280", marginTop: 4 },
  notice: { marginTop: 16, padding: 12, backgroundColor: "#eff6ff", borderRadius: 10, color: "#1d4ed8" },
  section: { fontSize: 15, fontWeight: "700", color: "#374151", marginBottom: 6 },
  provider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    marginBottom: 8,
  },
  providerMine: { borderColor: "#16a34a", backgroundColor: "#f0fdf4" },
  logo: { width: 36, height: 36, borderRadius: 8 },
  providerName: { flex: 1, fontSize: 16 },
  play: { fontSize: 16, fontWeight: "600", color: "#2563eb" },
  overview: { marginTop: 24, fontSize: 15, lineHeight: 21, color: "#374151" },
  credit: { marginTop: 24, fontSize: 12, color: "#9ca3af" },
  error: { color: "#b91c1c", padding: 16 },
});
