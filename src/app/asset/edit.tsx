import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";

import { Pills } from "../../components/ChoiceGrid";
import { useApplyPower } from "../../components/PowerCard";
import { Select } from "../../components/Select";
import {
  Button,
  Card,
  Empty,
  Field,
  Screen,
  styles as ui,
} from "../../components/ui";
import { useStore } from "../../lib/store";
import { useTheme } from "../../lib/theme";
import { VinScanner } from "../../components/VinScanner";
import { guessPower, POWER_OPTIONS } from "../../lib/powertrain";
import type { VinInfo } from "../../lib/vin";
import type { Power } from "../../lib/types";
import { fetchModels, MAKES, YEARS } from "../../lib/vehicles";

export default function EditAsset() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const asset = useStore((s) => s.assets.find((a) => a.id === id));
  const updateAsset = useStore((s) => s.updateAsset);

  const [name, setName] = useState(asset?.name ?? "");
  const [year, setYear] = useState(asset?.year ? String(asset.year) : "");
  const [make, setMake] = useState(asset?.make ?? "");
  const [model, setModel] = useState(asset?.model ?? "");
  const [rental, setRental] = useState(!!asset?.rental);
  const [power, setPower] = useState<Power | "">(asset?.power ?? "");
  const [vin, setVin] = useState<VinInfo | null>(null);
  const [scanning, setScanning] = useState(false);
  const applyPower = useApplyPower();
  const [models, setModels] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!year || !make) {
      setModels([]);
      return;
    }
    let live = true;
    setLoading(true);
    fetchModels(make, year).then((list) => {
      if (!live) return;
      setModels(list);
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [year, make]);

  if (!asset) {
    return (
      <Screen>
        <Empty
          icon="help-circle-outline"
          title="Not found"
          body="This item was removed."
        />
      </Screen>
    );
  }

  const save = () => {
    updateAsset(asset.id, {
      name: name.trim(),
      ...(asset.kind === "vehicle"
        ? {
            year: year ? Number(year) : undefined,
            make: make || undefined,
            model: model || undefined,
          }
        : { rental }),
    });
    if (vin) {
      const keep = (asset.facts ?? []).filter(
        (f) => !["vin", "engine", "trim"].includes(f.label.toLowerCase()),
      );
      const add = [
        { label: "VIN", value: vin.vin },
        vin.engine ? { label: "Engine", value: vin.engine } : null,
        vin.trim ? { label: "Trim", value: vin.trim } : null,
      ];
      updateAsset(asset.id, {
        facts: [
          ...keep,
          ...add.filter((f): f is { label: string; value: string } => !!f),
        ],
      });
    }
    // A new power can change which starter tasks fit, so that asks first.
    if (asset.kind === "vehicle" && power && power !== asset.power)
      applyPower(asset, power);
    router.back();
  };

  return (
    <Screen>
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
      />

      {asset.kind === "vehicle" ? (
        <>
          <Button
            small
            kind="plain"
            icon="barcode-outline"
            label={vin ? `VIN ${vin.vin}` : "Scan the VIN to fill this in"}
            onPress={() => setScanning(true)}
          />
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
                if (p) setPower(p);
              }}
            />
          ) : null}
          <View style={local.pair}>
            <View style={local.year}>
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
            </View>
            <View style={local.make}>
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
            </View>
          </View>
          <Select
            label="Model"
            value={model}
            options={models}
            placeholder={!year || !make ? "Pick year and make first" : "Model"}
            disabled={!year || !make}
            loading={loading}
            allowCustom
            emptyText="No models found. Type yours in the box above."
            onChange={setModel}
          />
          <Pills
            label="What powers it?"
            value={power}
            onChange={setPower}
            options={POWER_OPTIONS.map((o) => ({
              value: o.key,
              label: o.label,
            }))}
          />
        </>
      ) : (
        <Card style={local.rental}>
          <View style={local.rentalText}>
            <Text style={[ui.title, { color: t.text }]}>
              This is a rental property
            </Text>
            <Text style={[ui.sub, { color: t.sub }]}>
              Adds spots for tenant and lease details and marks the property on
              your list and reports.
            </Text>
          </View>
          <Switch
            value={rental}
            onValueChange={setRental}
            accessibilityLabel="This is a rental property"
          />
        </Card>
      )}

      <Button label="Save" disabled={!name.trim()} onPress={save} />
    </Screen>
  );
}

const local = StyleSheet.create({
  pair: { flexDirection: "row", gap: 12 },
  year: { flex: 2 },
  make: { flex: 3 },
  rental: { flexDirection: "row", alignItems: "center", gap: 12 },
  rentalText: { flex: 1, gap: 2 },
});
