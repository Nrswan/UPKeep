import { Ionicons } from "@expo/vector-icons";
import { router, Stack } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  type Answer,
  ApplianceQuestion,
  NONE,
} from "../../components/ApplianceQuestion";
import { PhotoStrip } from "../../components/PhotoStrip";
import { Select } from "../../components/Select";
import {
  Button,
  Card,
  Field,
  IconBadge,
  styles as ui,
  toNumber,
} from "../../components/ui";
import { APPLIANCES, findOption, UNSURE } from "../../lib/appliances";
import { describeInterval } from "../../lib/due";
import { VinScanner } from "../../components/VinScanner";
import type { VinInfo } from "../../lib/vin";
import {
  POWER_HOW_TO_TELL,
  POWER_OPTIONS,
  guessPower,
  powerLabel,
} from "../../lib/powertrain";
import { presetStartsOn, presetsFor } from "../../lib/presets";
import { ensurePermission } from "../../lib/reminders";
import { useStore } from "../../lib/store";
import { useTheme } from "../../lib/theme";
import type { AssetKind, Power } from "../../lib/types";
import { fetchModels, MAKES, vehicleLabel, YEARS } from "../../lib/vehicles";

/**
 * Adding a home or vehicle, one question per screen so nothing gets skipped
 * by accident. Each appliance needs an answer before moving on, and "I'm not
 * sure" is always a fine answer.
 */
type Step =
  | "kind"
  | "home-name"
  | "home-mode"
  | `ap:${string}`
  | "vehicle-ymm"
  | "vehicle-power"
  | "vehicle-details"
  | "tasks"
  | "review";

/**
 * Quick start skips the appliance questions and the task list. The appliances
 * start as "not sure" and the home screen asks about one a day instead.
 */
function stepsFor(kind: AssetKind, quick: boolean): Step[] {
  if (kind === "home") {
    return quick
      ? ["kind", "home-name", "home-mode", "review"]
      : [
          "kind",
          "home-name",
          "home-mode",
          ...APPLIANCES.map((c) => `ap:${c.key}` as Step),
          "tasks",
          "review",
        ];
  }
  return [
    "kind",
    "vehicle-ymm",
    "vehicle-power",
    "vehicle-details",
    "tasks",
    "review",
  ];
}

export default function NewAsset() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const addAsset = useStore((s) => s.addAsset);
  const updateAsset = useStore((s) => s.updateAsset);
  const remindersOn = useStore((s) => s.settings.remindersOn);
  const updateSettings = useStore((s) => s.updateSettings);

  const [kind, setKind] = useState<AssetKind>("home");
  const [index, setIndex] = useState(0);
  const [name, setName] = useState("");
  const [nameEdited, setNameEdited] = useState(false);
  const [mileage, setMileage] = useState("");
  const [year, setYear] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [vin, setVin] = useState<VinInfo | null>(null);
  const [scanning, setScanning] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  // What powers the vehicle. 'unsure' keeps every starter task so nothing is missed.
  const [power, setPower] = useState<Power | "unsure" | "">("");
  const [powerShowHow, setPowerShowHow] = useState(false);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [quick, setQuick] = useState<boolean | null>(null);
  // Presets the user switched by hand. Anything not in here follows the default.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  // Set when the owner taps an answer on the review screen to change it.
  const [fromReview, setFromReview] = useState(false);

  useEffect(() => {
    if (!year || !make) {
      setModels([]);
      return;
    }
    let live = true;
    setLoadingModels(true);
    fetchModels(make, year).then((list) => {
      if (!live) return;
      setModels(list);
      setLoadingModels(false);
    });
    return () => {
      live = false;
    };
  }, [year, make]);

  const steps = stepsFor(kind, quick === true);
  const step = steps[index];
  const last = index === steps.length - 1;

  // Start each step at the top.
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [index]);

  const autoName = vehicleLabel({ year, make, model });
  const shownName = kind === "vehicle" && !nameEdited ? autoName : name;
  const miles = toNumber(mileage);

  const guess = kind === "vehicle" ? guessPower(make, model) : undefined;
  const chosenPower: Power | undefined =
    power && power !== "unsure" ? power : undefined;
  const presets = presetsFor(kind, chosenPower, make);
  const key = (title: string) => `${kind}:${title}`;
  const isOn = (p: (typeof presets)[number]) =>
    toggled[key(p.title)] ?? presetStartsOn(p, chosenPower);
  const picked = presets.filter(isOn);

  const chosen = APPLIANCES.flatMap((c) =>
    (answers[c.key] ?? [])
      .filter((a) => a !== NONE)
      .map((option) => ({ category: c.key, option })),
  );
  const applianceTaskCount = chosen.reduce(
    (n, a) => n + (findOption(a.category, a.option)?.tasks.length ?? 0),
    0,
  );

  const canGo = (() => {
    if (step === "home-name") return name.trim().length > 0;
    if (step === "home-mode") return quick !== null;
    if (step.startsWith("ap:"))
      return (answers[step.slice(3)] ?? []).length > 0;
    if (step === "vehicle-details")
      return shownName.trim().length > 0 && miles != null;
    if (step === "vehicle-power") return power !== "";
    return !saving;
  })();

  const reviewIndex = steps.indexOf("review");
  const back = () => {
    if (fromReview) {
      setFromReview(false);
      setIndex(reviewIndex);
    } else if (index === 0) router.back();
    else setIndex(index - 1);
  };

  const next = async () => {
    if (!canGo) return;
    if (fromReview) {
      setFromReview(false);
      setIndex(reviewIndex);
      return;
    }
    if (!last) {
      // Fill in the guess when arriving at the power question for the first time.
      if (steps[index + 1] === "vehicle-power" && !power && guess)
        setPower(guess);
      setIndex(index + 1);
      return;
    }
    setSaving(true);
    const id = addAsset({
      kind,
      name: shownName,
      mileage:
        kind === "vehicle" && miles != null ? Math.round(miles) : undefined,
      year: year ? Number(year) : undefined,
      make: make || undefined,
      model: model || undefined,
      power: kind === "vehicle" ? chosenPower : undefined,
      photo: photos[0],
      presets: picked,
      appliances: kind === "home" ? chosen : undefined,
    });
    if (kind === "vehicle" && vin) {
      const facts = [
        { label: "VIN", value: vin.vin },
        vin.engine ? { label: "Engine", value: vin.engine } : null,
        vin.trim ? { label: "Trim", value: vin.trim } : null,
      ];
      updateAsset(id, {
        facts: facts.filter((f): f is { label: string; value: string } => !!f),
      });
    }
    if (remindersOn) {
      const ok = await ensurePermission();
      if (!ok) updateSettings({ remindersOn: false });
    }
    router.replace({ pathname: "/asset/[id]", params: { id } });
  };

  const nextLabel = fromReview
    ? "Back to review"
    : last
      ? kind === "home"
        ? "Add home"
        : "Add vehicle"
      : step === "vehicle-ymm" && !year && !make
        ? "Skip for now"
        : "Next";

  return (
    <KeyboardAvoidingView
      style={[local.flex, { backgroundColor: t.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen
        options={{
          title:
            index === 0
              ? "Add a home or vehicle"
              : kind === "home"
                ? "Add a home"
                : "Add a vehicle",
        }}
      />

      <View style={local.progressWrap}>
        <View style={[local.track, { backgroundColor: t.muted }]}>
          <View
            style={[
              local.fill,
              {
                backgroundColor: t.primary,
                width: `${((index + 1) / steps.length) * 100}%`,
              },
            ]}
          />
        </View>
        <Text style={[local.stepText, { color: t.sub }]}>
          Step {index + 1} of {steps.length}
        </Text>
      </View>

      <ScrollView
        ref={scroll}
        contentContainerStyle={local.body}
        keyboardShouldPersistTaps="handled"
      >
        {step === "kind" ? (
          <>
            <Text style={[local.question, { color: t.text }]}>
              What would you like to add?
            </Text>
            {(["home", "vehicle"] as const).map((k) => {
              const on = kind === k;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={k === "home" ? "A home" : "A vehicle"}
                  onPress={() => {
                    setKind(k);
                    setToggled({});
                  }}
                  style={[
                    local.bigChoice,
                    {
                      backgroundColor: on ? t.okBg : t.card,
                      borderColor: on ? t.primary : t.line,
                    },
                  ]}
                >
                  <Ionicons
                    name={k === "home" ? "home" : "car"}
                    size={34}
                    color={on ? t.primary : t.sub}
                  />
                  <View style={local.flex}>
                    <Text
                      style={[
                        local.bigLabel,
                        { color: on ? t.primary : t.text },
                      ]}
                    >
                      {k === "home" ? "A home" : "A vehicle"}
                    </Text>
                    <Text style={[ui.sub, { color: t.sub }]}>
                      {k === "home"
                        ? "We will walk through your appliances one at a time."
                        : "Track oil changes and more by date or mileage."}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </>
        ) : null}

        {step === "home-name" ? (
          <>
            <Text style={[local.question, { color: t.text }]}>
              What do you call this home?
            </Text>
            <Field
              label="Name"
              value={name}
              onChangeText={setName}
              placeholder="Our house, the rental on Elm"
              autoCapitalize="words"
            />
            <PhotoStrip
              label="Photo of the house (optional)"
              photos={photos}
              onChange={(p) => setPhotos(p.slice(-1))}
            />
            <Text style={[ui.sub, { color: t.sub }]}>
              Next we will ask about each appliance, one at a time. If you are
              not sure what you have, that is fine. We will show you how to
              check.
            </Text>
          </>
        ) : null}

        {step.startsWith("ap:") ? (
          <ApplianceQuestion
            key={step}
            category={step.slice(3)}
            value={answers[step.slice(3)] ?? []}
            onChange={(v) => setAnswers((a) => ({ ...a, [step.slice(3)]: v }))}
          />
        ) : null}

        {step === "vehicle-ymm" ? (
          <>
            <Text style={[local.question, { color: t.text }]}>
              What vehicle is it?
            </Text>
            <Button
              icon="barcode-outline"
              label={vin ? "Scan a different VIN" : "Scan the VIN (fastest)"}
              onPress={() => setScanning(true)}
            />
            {vin ? (
              <Card style={{ ...local.gap, backgroundColor: t.okBg }}>
                <Text style={[ui.title, { color: t.text }]}>
                  {vin.make ? "Found it" : "VIN saved"}
                </Text>
                <Text style={[ui.sub, { color: t.text }]}>
                  {vin.make
                    ? `${[vin.year, vin.make, vin.model, vin.trim].filter(Boolean).join(" ")}${vin.power ? `, ${powerLabel(vin.power).toLowerCase()}` : ""}. Check it below and change anything that is off.`
                    : "Pick the year, make and model below."}
                </Text>
                <Text style={[local.itemSub, { color: t.sub }]}>
                  VIN {vin.vin}
                </Text>
              </Card>
            ) : (
              <Text style={[ui.sub, { color: t.sub }]}>
                Or pick it yourself. The year is on your registration or
                insurance card if you are not sure.
              </Text>
            )}
            <Select
              label="Year"
              value={year}
              options={YEARS}
              placeholder="Year"
              onChange={(v) => {
                setYear(v);
                setModel("");
              }}
            />
            <Select
              label="Make"
              value={make}
              options={MAKES}
              placeholder="Make"
              allowCustom
              onChange={(v) => {
                setMake(v);
                setModel("");
              }}
            />
            <Select
              label="Model"
              value={model}
              options={models}
              placeholder={
                !year || !make ? "Pick year and make first" : "Model"
              }
              disabled={!year || !make}
              loading={loadingModels}
              allowCustom
              emptyText="No models found. Type yours in the box above."
              onChange={setModel}
            />
          </>
        ) : null}

        {scanning ? (
          <VinScanner
            visible={scanning}
            onClose={() => setScanning(false)}
            onFound={(info) => {
              setScanning(false);
              setVin(info);
              if (info.year) setYear(String(info.year));
              if (info.make) setMake(info.make);
              if (info.model) setModel(info.model);
              const p = info.power ?? guessPower(info.make, info.model);
              if (p) {
                setPower(p);
                setToggled({});
              }
            }}
          />
        ) : null}

        {step === "vehicle-details" ? (
          <>
            <Text style={[local.question, { color: t.text }]}>
              A couple of details
            </Text>
            <Field
              label="Name"
              value={shownName}
              onChangeText={(v) => {
                setName(v);
                setNameEdited(true);
              }}
              placeholder="Daily driver"
              autoCapitalize="words"
            />
            <Field
              label="Current mileage"
              value={mileage}
              onChangeText={setMileage}
              placeholder="84500"
              keyboardType="number-pad"
              hint="It is on the dashboard, usually labeled ODO. Close enough is fine."
            />
            <PhotoStrip
              label="Photo (optional)"
              photos={photos}
              onChange={(p) => setPhotos(p.slice(-1))}
            />
          </>
        ) : null}

        {step === "home-mode" ? (
          <>
            <Text style={[local.question, { color: t.text }]}>
              How much time do you have?
            </Text>
            <Text style={[ui.sub, { color: t.sub }]}>
              Either way you get a full upkeep schedule. You can add details any
              time.
            </Text>
            {[
              {
                key: true,
                title: "Quick start",
                about:
                  "Done in under a minute. We ask about your appliances one at a time over the next few days.",
                icon: "flash-outline",
              },
              {
                key: false,
                title: "Answer questions now",
                about:
                  "About 2 minutes. A few questions about your cooling, heating, water heater and other appliances.",
                icon: "list-outline",
              },
            ].map((o) => {
              const on = quick === o.key;
              return (
                <Pressable
                  key={o.title}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={o.title}
                  onPress={() => {
                    setQuick(o.key);
                    // Quick start marks every appliance "not sure" so the home screen can ask later.
                    setAnswers(
                      o.key
                        ? Object.fromEntries(
                            APPLIANCES.map((c) => [c.key, [UNSURE]]),
                          )
                        : {},
                    );
                  }}
                  style={[
                    local.option,
                    {
                      backgroundColor: on ? t.okBg : t.card,
                      borderColor: on ? t.primary : t.line,
                    },
                  ]}
                >
                  <Ionicons
                    name={o.icon as keyof typeof Ionicons.glyphMap}
                    size={26}
                    color={on ? t.primary : t.sub}
                  />
                  <View style={local.flex}>
                    <Text
                      style={[
                        local.itemTitle,
                        { color: on ? t.primary : t.text },
                      ]}
                    >
                      {o.title}
                    </Text>
                    <Text style={[local.itemSub, { color: t.sub }]}>
                      {o.about}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </>
        ) : null}

        {step === "vehicle-power" ? (
          <>
            <Text style={[local.question, { color: t.text }]}>
              What powers it?
            </Text>
            <Text style={[ui.sub, { color: t.sub }]}>
              {guess && power === guess
                ? `We picked ${powerLabel(guess).toLowerCase()} from the model. Change it if that is wrong.`
                : "This decides the starter schedule, so an electric car does not get oil changes."}
            </Text>
            {[
              ...POWER_OPTIONS,
              {
                key: "unsure" as const,
                label: "I'm not sure",
                about: "You get every task and can turn off what does not fit.",
                icon: "help-circle-outline",
              },
            ].map((o) => {
              const on = power === o.key;
              return (
                <Pressable
                  key={o.key}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={o.label}
                  onPress={() => {
                    setPower(o.key);
                    setToggled({});
                    if (o.key === "unsure") setPowerShowHow(true);
                  }}
                  style={[
                    local.option,
                    {
                      backgroundColor: on ? t.okBg : t.card,
                      borderColor: on ? t.primary : t.line,
                    },
                  ]}
                >
                  <Ionicons
                    name={o.icon as keyof typeof Ionicons.glyphMap}
                    size={24}
                    color={on ? t.primary : t.sub}
                  />
                  <View style={local.flex}>
                    <Text
                      style={[
                        local.itemTitle,
                        { color: on ? t.primary : t.text },
                      ]}
                    >
                      {o.label}
                    </Text>
                    <Text style={[local.itemSub, { color: t.sub }]}>
                      {o.about}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
            {powerShowHow ? (
              <Card style={local.gap}>
                <Text style={[ui.title, { color: t.text }]}>How to tell</Text>
                {POWER_HOW_TO_TELL.map((h) => (
                  <Text key={h} style={[ui.sub, { color: t.text }]}>
                    {h}
                  </Text>
                ))}
              </Card>
            ) : (
              <Button
                small
                kind="plain"
                icon="help-circle-outline"
                label="How do I tell?"
                onPress={() => setPowerShowHow(true)}
              />
            )}
          </>
        ) : null}

        {step === "tasks" ? (
          <>
            <Text style={[local.question, { color: t.text }]}>
              {kind === "home" ? "General house jobs" : "Starter schedule"}
            </Text>
            <Text style={[ui.sub, { color: t.sub }]}>
              {kind === "home"
                ? "These apply to almost every home. Turn off any that do not fit yours."
                : "A general schedule, not the factory one for this model. Turn off what does not apply. You can match intervals to your owner's manual later."}
            </Text>
            <Card style={local.list}>
              {presets.map((p, i) => {
                const on = isOn(p);
                return (
                  <Pressable
                    key={p.title}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    onPress={() =>
                      setToggled((o) => ({ ...o, [key(p.title)]: !on }))
                    }
                    style={[
                      local.item,
                      i > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: t.line,
                      },
                    ]}
                  >
                    <Ionicons
                      name={on ? "checkbox" : "square-outline"}
                      size={24}
                      color={on ? t.primary : t.sub}
                    />
                    <View style={local.flex}>
                      <Text
                        style={[
                          local.itemTitle,
                          { color: on ? t.text : t.sub },
                        ]}
                      >
                        {p.title}
                      </Text>
                      <Text style={[local.itemSub, { color: t.sub }]}>
                        {describeInterval(p)}
                      </Text>
                      {p.note && (p.only || p.offFor) ? (
                        <Text style={[local.itemSub, { color: t.sub }]}>
                          {p.note}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </Card>
          </>
        ) : null}

        {step === "review" ? (
          <>
            <Text style={[local.question, { color: t.text }]}>Look right?</Text>
            <Card style={local.gap}>
              <Text style={[ui.title, { color: t.text }]}>{shownName}</Text>
              {kind === "vehicle" ? (
                <Text style={[ui.sub, { color: t.sub }]}>
                  {[
                    autoName && autoName !== shownName ? autoName : "",
                    chosenPower ? powerLabel(chosenPower) : "",
                    miles != null
                      ? `${Math.round(miles).toLocaleString()} miles`
                      : "",
                  ]
                    .filter(Boolean)
                    .join("  ·  ")}
                </Text>
              ) : null}
              <Text style={[ui.sub, { color: t.sub }]}>
                {picked.length + applianceTaskCount} upkeep{" "}
                {picked.length + applianceTaskCount === 1 ? "task" : "tasks"}{" "}
                will be added.
              </Text>
            </Card>

            {kind === "home" && quick ? (
              <Card style={local.gap}>
                <Text style={[ui.label, { color: t.sub }]}>APPLIANCES</Text>
                <Text style={[ui.sub, { color: t.text }]}>
                  You will get one quick question a day on the home screen, like
                  what kind of water heater you have. Each takes about a minute.
                </Text>
                <Button
                  small
                  kind="plain"
                  label="Answer them now instead"
                  onPress={() => {
                    setQuick(false);
                    setAnswers({});
                    setIndex(
                      stepsFor("home", false).indexOf(
                        `ap:${APPLIANCES[0].key}` as Step,
                      ),
                    );
                  }}
                />
              </Card>
            ) : kind === "home" ? (
              <Card style={local.gap}>
                <Text style={[ui.label, { color: t.sub }]}>APPLIANCES</Text>
                {APPLIANCES.map((c) => {
                  const a = answers[c.key] ?? [];
                  const text = a.includes(NONE)
                    ? "None"
                    : a.includes(UNSURE)
                      ? "Not sure yet"
                      : a
                          .map((o) => findOption(c.key, o)?.label ?? o)
                          .join(" and ");
                  return (
                    <Pressable
                      key={c.key}
                      accessibilityRole="button"
                      accessibilityLabel={`${c.label}: ${text}. Tap to change`}
                      onPress={() => {
                        setFromReview(true);
                        setIndex(steps.indexOf(`ap:${c.key}`));
                      }}
                      style={local.reviewRow}
                    >
                      <IconBadge name={c.icon} color={c.color} size={34} />
                      <Text style={[local.reviewLabel, { color: t.text }]}>
                        {c.label}
                      </Text>
                      <Text
                        style={[
                          local.reviewValue,
                          {
                            color: a.includes(UNSURE)
                              ? t.warn
                              : a.includes(NONE)
                                ? t.sub
                                : t.text,
                          },
                        ]}
                        numberOfLines={2}
                      >
                        {text}
                      </Text>
                      <Ionicons name="create-outline" size={18} color={t.sub} />
                    </Pressable>
                  );
                })}
              </Card>
            ) : null}

            {kind === "home" && chosen.some((a) => a.option === UNSURE) ? (
              <Text style={[ui.sub, { color: t.sub }]}>
                Anything marked not sure gets the upkeep that fits every type.
                Open it from your home any time to see how to check and set the
                type.
              </Text>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      <View
        style={[
          local.footer,
          {
            borderTopColor: t.line,
            backgroundColor: t.bg,
            paddingBottom: insets.bottom + 10,
          },
        ]}
      >
        <View style={local.footerBack}>
          <Button
            kind="plain"
            label={index === 0 ? "Cancel" : "Back"}
            onPress={back}
          />
        </View>
        <View style={local.footerNext}>
          <Button label={nextLabel} disabled={!canGo} onPress={next} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const local = StyleSheet.create({
  flex: { flex: 1 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
  },
  progressWrap: { paddingHorizontal: 16, paddingTop: 8, gap: 6 },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
  stepText: { fontSize: 12, fontWeight: "600" },
  body: { padding: 16, paddingBottom: 32, gap: 14 },
  question: { fontSize: 24, fontWeight: "800" },
  bigChoice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 18,
  },
  bigLabel: { fontSize: 19, fontWeight: "700" },
  list: { paddingVertical: 2 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
    minHeight: 48,
  },
  itemTitle: { fontSize: 16, fontWeight: "500" },
  itemSub: { fontSize: 13, marginTop: 1 },
  gap: { gap: 10 },
  reviewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
  },
  reviewLabel: { fontSize: 15, fontWeight: "600", width: 104 },
  reviewValue: { flex: 1, fontSize: 15, textAlign: "right" },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerBack: { flex: 1 },
  footerNext: { flex: 2 },
});
