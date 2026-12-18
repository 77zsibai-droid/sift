import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";

export function TitleRow(props: {
  title: string;
  year?: number;
  mediaType: "movie" | "tv";
  poster?: string;
  subtitle?: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={props.onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      {props.poster ? (
        <Image source={props.poster} style={styles.poster} contentFit="cover" />
      ) : (
        <View style={[styles.poster, styles.noPoster]} />
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{props.title}</Text>
        <Text style={styles.meta}>
          {props.mediaType === "tv" ? "Series" : "Movie"}
          {props.year ? ` · ${props.year}` : ""}
        </Text>
        {props.subtitle ? (
          <Text style={styles.meta} numberOfLines={2}>
            {props.subtitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, paddingVertical: 8, alignItems: "center" },
  poster: { width: 56, height: 84, borderRadius: 6 },
  noPoster: { backgroundColor: "#e5e7eb" },
  title: { fontSize: 17, fontWeight: "600" },
  meta: { fontSize: 14, color: "#6b7280", marginTop: 2 },
});
