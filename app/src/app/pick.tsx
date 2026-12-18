import { router, useLocalSearchParams } from "expo-router";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { TitleRow } from "@/components/TitleRow";
import type { LookupResult } from "@/lib/api";

export default function Pick() {
  const { data } = useLocalSearchParams<{ data: string }>();
  const result: LookupResult = data ? JSON.parse(data) : { candidates: [] };
  const shared = result.sharedLink ? JSON.stringify(result.sharedLink) : undefined;

  return (
    <View style={styles.screen}>
      {result.guessedTitle ? <Text style={styles.hint}>Results for "{result.guessedTitle}"</Text> : null}
      <FlatList
        data={result.candidates}
        keyExtractor={(c) => `${c.mediaType}-${c.id}`}
        renderItem={({ item }) => (
          <TitleRow
            {...item}
            subtitle={item.overview}
            onPress={() =>
              router.push({
                pathname: "/title/[mediaType]/[id]",
                params: { mediaType: item.mediaType, id: String(item.id), shared },
              })
            }
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16, backgroundColor: "#fff" },
  hint: { color: "#6b7280", marginBottom: 8 },
});
