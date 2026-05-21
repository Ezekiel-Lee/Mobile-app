// src/components/common/BatteryIndicator.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { getBatteryLevel, getBatteryState, subscribeToBatteryChanges } from '../../services/battery/batteryService';

export default function BatteryIndicator() {
  const [level, setLevel] = useState<number | null>(null);
  const [state, setState] = useState<string>('');

  useEffect(() => {
    // Get initial values
    getBatteryLevel().then(setLevel).catch(() => {});
    getBatteryState().then(setState).catch(() => {});

    // Subscribe to changes
    let subscription: any;
    try {
      subscription = subscribeToBatteryChanges((newLevel) => {
        setLevel(newLevel);
        getBatteryState().then(setState).catch(() => {});
      });
    } catch (e) {}

    return () => {
      if (subscription?.remove) subscription.remove();
    };
  }, []);

  if (level === null) return null;

  const color = level > 50 ? '#27ae60' : level > 20 ? '#f1c40f' : '#e74c3c';
  const icon = state === 'Charging' ? '⚡' : level > 50 ? '🔋' : level > 20 ? '🪫' : '🔴';

  return (
    <View style={styles.container}>
      <Text style={styles.icon}>{icon}</Text>
      <Text style={[styles.text, { color }]}>{level}%</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ffffff20',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  icon: { fontSize: 12 },
  text: { fontSize: 12, fontWeight: '700' },
});
