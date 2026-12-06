import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

export function PremiumStar({ size = 14 }: { size?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel="VastMind Premium" onPress={() => setOpen((value) => !value)}>
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Defs>
            <LinearGradient id="vmStar" x1="2" y1="2" x2="22" y2="22">
              <Stop offset="0" stopColor="#00C6FF" />
              <Stop offset="0.55" stopColor="#5B7CFF" />
              <Stop offset="1" stopColor="#B44CFF" />
            </LinearGradient>
          </Defs>
          <Path fill="url(#vmStar)" d="M12 2.2 14.7 8.4l6.8.6-5.2 4.4 1.6 6.6L12 16.6 6.1 20l1.6-6.6L2.5 9l6.8-.6L12 2.2Z" />
        </Svg>
      </Pressable>
      {open ? <Text style={{ position: "absolute", top: size + 2, left: -28, width: 120, fontSize: 11, color: "#15182f" }}>VastMind Premium</Text> : null}
    </View>
  );
}
