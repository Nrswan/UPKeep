import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { DisclaimerGate } from "../components/DisclaimerGate";
import { GuideGate } from "../components/Guide";
import { IntroAnimation } from "../components/IntroAnimation";
import { setupNotifications, syncReminders } from "../lib/reminders";
import { useStore } from "../lib/store";
import { useTheme } from "../lib/theme";

setupNotifications();

export default function RootLayout() {
  const t = useTheme();
  const hydrated = useStore((s) => s.hydrated);
  const assets = useStore((s) => s.assets);
  const tasks = useStore((s) => s.tasks);
  const logs = useStore((s) => s.logs);
  const warranties = useStore((s) => s.warranties);
  const settings = useStore((s) => s.settings);
  const policies = useStore((s) => s.policies);
  const chores = useStore((s) => s.chores);
  const choreLogs = useStore((s) => s.choreLogs);
  const members = useStore((s) => s.members);
  const [intro, setIntro] = useState(true);

  // Reminders are rebuilt from scratch whenever saved data changes.
  useEffect(() => {
    if (hydrated)
      syncReminders({
        assets,
        tasks,
        logs,
        warranties,
        settings,
        policies,
        chores,
        choreLogs,
        members,
      });
  }, [
    hydrated,
    assets,
    tasks,
    logs,
    warranties,
    settings,
    policies,
    chores,
    choreLogs,
    members,
  ]);

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {hydrated ? (
        <DisclaimerGate>
          <GuideGate>
            <StatusBar style="auto" />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: t.bg },
                headerTintColor: t.text,
                headerShadowVisible: false,
                contentStyle: { backgroundColor: t.bg },
                headerBackButtonDisplayMode: "minimal",
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="asset/new"
                options={{
                  title: "Add a home or vehicle",
                  presentation: "modal",
                }}
              />
              <Stack.Screen name="asset/[id]" options={{ title: "" }} />
              <Stack.Screen
                name="task/new"
                options={{ title: "New task", presentation: "modal" }}
              />
              <Stack.Screen name="task/[id]" options={{ title: "" }} />
              <Stack.Screen
                name="appliance/new"
                options={{ title: "Add an appliance", presentation: "modal" }}
              />
              <Stack.Screen name="appliance/[id]" options={{ title: "" }} />
              <Stack.Screen
                name="project/new"
                options={{ title: "Start a project", presentation: "modal" }}
              />
              <Stack.Screen name="project/[id]" options={{ title: "" }} />
              <Stack.Screen
                name="asset/edit"
                options={{ title: "Edit", presentation: "modal" }}
              />
              <Stack.Screen
                name="pro/new"
                options={{ title: "Add a pro", presentation: "modal" }}
              />
              <Stack.Screen name="pro/[id]" options={{ title: "" }} />
              <Stack.Screen
                name="pro/job"
                options={{ title: "Job", presentation: "modal" }}
              />
              <Stack.Screen
                name="seasonal"
                options={{ title: "Seasonal checklist" }}
              />
              <Stack.Screen name="buys" options={{ title: "Things I buy" }} />
              <Stack.Screen
                name="buy"
                options={{ title: "Add", presentation: "modal" }}
              />
              <Stack.Screen
                name="asset/transfer"
                options={{ title: "Hand off" }}
              />
              <Stack.Screen
                name="import"
                options={{ title: "Import records", presentation: "modal" }}
              />
              <Stack.Screen name="docs" options={{ title: "Documents" }} />
              <Stack.Screen
                name="doc"
                options={{ title: "Document", presentation: "modal" }}
              />
              <Stack.Screen
                name="insurance-for"
                options={{ title: "Insurance" }}
              />
              <Stack.Screen
                name="guide"
                options={{
                  headerShown: false,
                  presentation: "fullScreenModal",
                }}
              />
              <Stack.Screen
                name="policy"
                options={{ title: "Policy", presentation: "modal" }}
              />
              <Stack.Screen
                name="claim"
                options={{ title: "Claim", presentation: "modal" }}
              />
              <Stack.Screen
                name="insurance-details"
                options={{ title: "Details for insurance" }}
              />
              <Stack.Screen name="chores" options={{ title: "Chores" }} />
              <Stack.Screen
                name="chore"
                options={{ title: "Chore", presentation: "modal" }}
              />
              <Stack.Screen name="household" options={{ title: "Household" }} />
              <Stack.Screen
                name="member"
                options={{ title: "Person", presentation: "modal" }}
              />
              <Stack.Screen
                name="inventory"
                options={{ title: "Home inventory" }}
              />
              <Stack.Screen
                name="item"
                options={{ title: "Item", presentation: "modal" }}
              />
              <Stack.Screen name="search" options={{ title: "Search" }} />
              <Stack.Screen
                name="disclaimer"
                options={{ title: "Safety and disclaimer" }}
              />
              <Stack.Screen
                name="warranty/new"
                options={{ title: "Add a warranty", presentation: "modal" }}
              />
              <Stack.Screen
                name="warranty/[id]"
                options={{ title: "Warranty" }}
              />
            </Stack>
          </GuideGate>
        </DisclaimerGate>
      ) : null}
      {intro ? <IntroAnimation onDone={() => setIntro(false)} /> : null}
    </View>
  );
}
