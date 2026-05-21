// src/services/battery/batteryService.ts
import * as Battery from 'expo-battery';
import { Alert } from 'react-native';

// ─── Get battery level ─────────────────────────────────────────────────────
export async function getBatteryLevel(): Promise<number> {
  const level = await Battery.getBatteryLevelAsync();
  return Math.round(level * 100);
}

// ─── Get battery state ─────────────────────────────────────────────────────
export async function getBatteryState(): Promise<string> {
  const state = await Battery.getBatteryStateAsync();
  switch (state) {
    case Battery.BatteryState.CHARGING:    return 'Charging';
    case Battery.BatteryState.FULL:        return 'Full';
    case Battery.BatteryState.UNPLUGGED:   return 'Unplugged';
    default:                               return 'Unknown';
  }
}

// ─── Check if low battery ──────────────────────────────────────────────────
export async function isLowBattery(): Promise<boolean> {
  const level = await getBatteryLevel();
  return level < 20;
}

// ─── Warn if battery too low for sensor activity ──────────────────────────
export async function checkBatteryForActivity(activityName: string): Promise<boolean> {
  const level = await getBatteryLevel();
  const state = await getBatteryState();

  if (level < 10) {
    Alert.alert(
      '🔋 Critical Battery',
      `Battery is at ${level}%. Please charge before starting ${activityName}.`,
      [{ text: 'OK' }]
    );
    return false;
  }

  if (level < 20 && state !== 'Charging') {
    Alert.alert(
      '🔋 Low Battery Warning',
      `Battery is at ${level}%. Sensor activities may drain battery quickly. Consider charging first.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Continue Anyway', style: 'default' },
      ]
    );
  }

  return true;
}

// ─── Subscribe to battery level changes ───────────────────────────────────
export function subscribeToBatteryChanges(
  callback: (level: number) => void
): Battery.Subscription {
  return Battery.addBatteryLevelListener(({ batteryLevel }) => {
    const percentage = Math.round(batteryLevel * 100);
    callback(percentage);

    // Auto-warn when drops below 20%
    if (percentage === 20) {
      Alert.alert(
        '🔋 Low Battery',
        'Battery at 20%. Data is saved locally and will sync when charged.',
        [{ text: 'OK' }]
      );
    }
  });
}

// ─── Optimize sync based on battery ───────────────────────────────────────
export async function shouldSyncNow(): Promise<boolean> {
  const level = await getBatteryLevel();
  const state = await getBatteryState();

  // Only sync in background if battery > 30% or charging
  return level > 30 || state === 'Charging';
}
