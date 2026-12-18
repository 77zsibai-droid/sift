import { Link, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, Text } from "react-native";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack>
        <Stack.Screen
          name="index"
          options={{
            title: "Sift",
            headerRight: () => (
              <Link href="/settings" asChild>
                <Pressable hitSlop={12}>
                  <Text style={{ fontSize: 16, color: "#2563eb" }}>My services</Text>
                </Pressable>
              </Link>
            ),
          }}
        />
        <Stack.Screen name="pick" options={{ title: "Which one?" }} />
        <Stack.Screen name="title/[mediaType]/[id]" options={{ title: "" }} />
        <Stack.Screen name="settings" options={{ title: "My services" }} />
      </Stack>
    </>
  );
}
