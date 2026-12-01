import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../lib/theme';
import { cleanVin, decodeVin, findVin, type VinInfo, vinCheckDigitOk } from '../lib/vin';
import { Button, styles as ui } from './ui';

const native = Platform.OS !== 'web';

/**
 * Scans the VIN barcode in the driver door jamb, at the bottom of the
 * windshield or on the registration, then looks it up. The VIN can also be
 * typed. Calls onFound with whatever the lookup knew; when the lookup fails,
 * onFound still gets the VIN so it can be saved.
 */
export function VinScanner({ visible, onClose, onFound }: { visible: boolean; onClose: () => void; onFound: (info: VinInfo, lookedUp: boolean) => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [perm, requestPerm] = useCameraPermissions();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const handled = useRef(false);

  const reset = () => {
    handled.current = false;
    setTyped('');
    setBusy(false);
    setProblem('');
  };

  const lookUp = async (vin: string) => {
    setBusy(true);
    setProblem('');
    try {
      const info = await decodeVin(vin);
      reset();
      onFound(info, true);
    } catch {
      setBusy(false);
      handled.current = false;
      setProblem(`Got the VIN ${vin}, but could not look it up. Check your connection and try again, or use it as is and pick the details yourself.`);
      setTyped(vin);
    }
  };

  const onScan = ({ data }: { data: string }) => {
    if (handled.current || busy) return;
    const vin = findVin(data);
    if (!vin) return;
    handled.current = true;
    lookUp(vin);
  };

  const clean = cleanVin(typed);
  const typedOk = clean.length === 17 && vinCheckDigitOk(clean);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <View style={[local.wrap, { backgroundColor: t.bg, paddingTop: native ? 16 : insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <View style={local.head}>
          <Text style={[local.title, { color: t.text }]}>Scan the VIN</Text>
          <Button small kind="plain" label="Close" onPress={() => { reset(); onClose(); }} />
        </View>
        <Text style={[ui.sub, { color: t.sub }]}>
          Point the camera at the VIN barcode on the sticker inside the driver door. It is also on the registration card and at the bottom of the windshield.
        </Text>

        {native ? (
          perm?.granted ? (
            <View style={[local.camBox, { borderColor: t.primary }]}>
              <CameraView
                style={local.cam}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['code39', 'code128', 'datamatrix', 'pdf417', 'qr'] }}
                onBarcodeScanned={busy ? undefined : onScan}
              />
              <View pointerEvents="none" style={[local.aim, { borderColor: '#FFFFFF' }]} />
            </View>
          ) : (
            <View style={[local.camBox, local.center, { borderColor: t.line, backgroundColor: t.card }]}>
              <Ionicons name="barcode-outline" size={48} color={t.sub} />
              {perm && !perm.canAskAgain ? (
                <>
                  <Text style={[ui.sub, local.text, { color: t.text }]}>Camera access is off for this app.</Text>
                  <Button small kind="plain" label="Open phone settings" onPress={() => Linking.openSettings()} />
                </>
              ) : (
                <Button small label="Turn on the camera" onPress={() => requestPerm()} />
              )}
            </View>
          )
        ) : null}

        {busy ? (
          <View style={local.row}>
            <ActivityIndicator color={t.primary} />
            <Text style={[ui.sub, { color: t.text }]}>Looking it up</Text>
          </View>
        ) : null}
        {problem ? <Text style={[ui.sub, { color: t.warn }]}>{problem}</Text> : null}

        <Text style={[ui.label, { color: t.sub }]}>{native ? 'Or type it' : 'Type the VIN'}</Text>
        <TextInput
          value={typed}
          onChangeText={(v) => setTyped(v.toUpperCase())}
          placeholder="17 letters and numbers"
          placeholderTextColor={t.sub}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={20}
          accessibilityLabel="VIN"
          style={[ui.input, local.vin, { color: t.text, backgroundColor: t.card, borderColor: t.line }]}
        />
        {clean.length === 17 && !typedOk ? <Text style={[ui.sub, { color: t.danger }]}>That VIN does not check out. Look for a mistyped letter or number.</Text> : null}
        <Button label="Look it up" disabled={!typedOk || busy} onPress={() => lookUp(clean)} />
        {problem && typedOk ? (
          <Button kind="plain" label="Use the VIN without looking it up" onPress={() => { const vin = clean; reset(); onFound({ vin }, false); }} />
        ) : null}
      </View>
    </Modal>
  );
}

const local = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: 20, gap: 12 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 24, fontWeight: '800' },
  camBox: { height: 260, borderRadius: 16, overflow: 'hidden', borderWidth: 2 },
  cam: { flex: 1 },
  aim: { position: 'absolute', left: '8%', right: '8%', top: '38%', height: 70, borderWidth: 2, borderRadius: 10 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 10, padding: 16 },
  text: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  vin: { letterSpacing: 1.5, fontSize: 18 },
});
