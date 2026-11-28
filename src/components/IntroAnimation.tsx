import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Ellipse, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';

import { APP_NAME } from '../lib/brand';
import { gradients } from '../lib/theme';
import { Mascot } from './Mascot';

const native = Platform.OS !== 'web';

// Stage layout. The dog runs along the ground into the door of the house.
const STAGE_W = 320;
const STAGE_H = 210;
const GROUND = 196;
const HOUSE_W = 160;
const HOUSE_H = 144;
const HOUSE_LEFT = 150;
const DOG = 80;
const DOOR_X = HOUSE_LEFT + HOUSE_W / 2;
const START_X = -DOG - 200;
const END_X = DOOR_X - DOG / 2;

/** The dog house, drawn to match the dog's orange beanie. */
function DogHouse() {
  return (
    <Svg width={HOUSE_W} height={HOUSE_H} viewBox="0 0 200 180">
      <Ellipse cx="100" cy="174" rx="92" ry="6" fill="rgba(0,0,0,0.18)" />
      <Rect x="30" y="72" width="140" height="102" rx="4" fill="#C17F3E" />
      <Line x1="30" y1="98" x2="170" y2="98" stroke="#A86A2F" strokeWidth="2" />
      <Line x1="30" y1="124" x2="170" y2="124" stroke="#A86A2F" strokeWidth="2" />
      <Line x1="30" y1="150" x2="170" y2="150" stroke="#A86A2F" strokeWidth="2" />
      <Polygon points="6,84 100,8 194,84" fill="#E8742A" />
      <Polygon points="6,84 100,8 194,84 186,92 100,22 14,92" fill="#C85A18" />
      <Path d="M72 174 L72 128 A28 28 0 0 1 128 128 L128 174 Z" fill="#3A2414" />
      <Rect x="68" y="80" width="64" height="18" rx="5" fill="#FFF4E0" />
      <SvgText x="100" y="93.5" fontSize="11" fontWeight="800" fill="#8A4A14" textAnchor="middle">
        HOME-E
      </SvgText>
    </Svg>
  );
}

/**
 * Plays once each time the app starts: Home-E runs in and ducks into his dog
 * house, then the app shows. Tap to skip. Skipped when Reduce Motion is on.
 */
export function IntroAnimation({ onDone }: { onDone: () => void }) {
  const run = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const enter = useRef(new Animated.Value(0)).current;
  const wiggle = useRef(new Animated.Value(0)).current;
  const heart = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const finished = useRef(false);

  const finish = (fast = false) => {
    if (finished.current) return;
    finished.current = true;
    Animated.timing(fade, { toValue: 0, duration: fast ? 180 : 380, useNativeDriver: native }).start(() => onDone());
  };

  useEffect(() => {
    let cancelled = false;
    const hopping = Animated.loop(
      Animated.sequence([
        Animated.timing(hop, { toValue: 1, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: native }),
        Animated.timing(hop, { toValue: 0, duration: 130, easing: Easing.in(Easing.quad), useNativeDriver: native }),
      ])
    );
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) {
          setTimeout(() => finish(), 600);
          return;
        }
        hopping.start();
        Animated.sequence([
          Animated.timing(run, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
          Animated.timing(enter, { toValue: 1, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: native }),
          Animated.parallel([
            Animated.sequence([
              Animated.timing(wiggle, { toValue: 1, duration: 90, useNativeDriver: native }),
              Animated.timing(wiggle, { toValue: -1, duration: 120, useNativeDriver: native }),
              Animated.timing(wiggle, { toValue: 0, duration: 90, useNativeDriver: native }),
            ]),
            Animated.timing(heart, { toValue: 1, duration: 520, easing: Easing.out(Easing.back(2)), useNativeDriver: native }),
          ]),
          Animated.delay(450),
        ]).start(({ finished: ok }) => {
          hopping.stop();
          if (ok) finish();
        });
      });
    return () => {
      cancelled = true;
      hopping.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dogX = run.interpolate({ inputRange: [0, 1], outputRange: [START_X, END_X] });
  const dogY = Animated.add(
    hop.interpolate({ inputRange: [0, 1], outputRange: [0, -16] }),
    enter.interpolate({ inputRange: [0, 1], outputRange: [0, 30] })
  );
  const dogScale = enter.interpolate({ inputRange: [0, 1], outputRange: [1, 0.25] });
  const dogTilt = hop.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '6deg'] });
  const dogOpacity = enter.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.8, 0] });
  const houseTilt = wiggle.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-3deg', '0deg', '3deg'] });
  const heartY = heart.interpolate({ inputRange: [0, 1], outputRange: [10, -24] });
  const heartOpacity = heart.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] });
  const titleOpacity = run.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0, 1] });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]} testID="intro">
      <Pressable style={local.fill} onPress={() => finish(true)} accessibilityRole="button" accessibilityLabel={`${APP_NAME}. Tap to skip`}>
        <LinearGradient colors={gradients.hero as unknown as [string, string, ...string[]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={local.fill}>
          <View style={local.center}>
            <View style={local.stage}>
              <View style={local.ground} />
              <Animated.View style={[local.house, { transform: [{ rotate: houseTilt }] }]}>
                <DogHouse />
              </Animated.View>
              <Animated.Text style={[local.heart, { opacity: heartOpacity, transform: [{ translateY: heartY }, { scale: heart }] }]}>❤️</Animated.Text>
              <Animated.View
                style={[
                  local.dog,
                  { opacity: dogOpacity, transform: [{ translateX: dogX }, { translateY: dogY }, { rotate: dogTilt }, { scale: dogScale }] },
                ]}
              >
                <Mascot mood="happy" size={DOG} />
              </Animated.View>
            </View>
            <Animated.View style={{ opacity: titleOpacity }}>
              <Text style={local.title}>{APP_NAME}</Text>
              <Text style={local.sub}>Home and car upkeep, made easy</Text>
            </Animated.View>
          </View>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
}

const local = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  stage: { width: STAGE_W, height: STAGE_H, overflow: 'visible' },
  ground: { position: 'absolute', left: -40, right: -40, top: GROUND - 2, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  house: { position: 'absolute', left: HOUSE_LEFT, top: GROUND - HOUSE_H + 6, width: HOUSE_W, height: HOUSE_H },
  heart: { position: 'absolute', left: DOOR_X - 14, top: GROUND - HOUSE_H - 30, fontSize: 28 },
  dog: { position: 'absolute', left: 0, top: GROUND - DOG - 2, width: DOG, height: DOG },
  title: { color: '#FFFFFF', fontSize: 34, fontWeight: '900', textAlign: 'center' },
  sub: { color: 'rgba(255,255,255,0.85)', fontSize: 15, textAlign: 'center', marginTop: 4 },
});
