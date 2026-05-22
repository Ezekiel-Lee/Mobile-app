// src/utils/parallelUtils.ts
import {
  getParachuteLeaderboard,
  getSoundLeaderboard, getHandFanLeaderboard,
  getEarthquakeLeaderboard, getStretchLeaderboard,
  getReactionLeaderboard, getBreathingLeaderboard,
} from '../services/firebase/activityService';
import { getBatteryLevel, getBatteryState } from '../services/battery/batteryService';

// ─── Fetch all 7 leaderboards in parallel ─────────────────────────────────
export async function fetchAllLeaderboardsParallel() {
  const [parachute, sound, handFan, earthquake, stretch, reaction, breathing] =
    await Promise.allSettled([
      getParachuteLeaderboard(),
      getSoundLeaderboard(),
      getHandFanLeaderboard(),
      getEarthquakeLeaderboard(),
      getStretchLeaderboard(),
      getReactionLeaderboard(),
      getBreathingLeaderboard(),
    ]);

  return {
    parachute:  parachute.status  === 'fulfilled' ? parachute.value  : [],
    sound:      sound.status      === 'fulfilled' ? sound.value      : [],
    handFan:    handFan.status    === 'fulfilled' ? handFan.value    : [],
    earthquake: earthquake.status === 'fulfilled' ? earthquake.value : [],
    stretch:    stretch.status    === 'fulfilled' ? stretch.value    : [],
    reaction:   reaction.status   === 'fulfilled' ? reaction.value   : [],
    breathing:  breathing.status  === 'fulfilled' ? breathing.value  : [],
  };
}

// ─── Fetch device status in parallel ──────────────────────────────────────
export async function fetchDeviceStatusParallel() {
  const [levelResult, stateResult] = await Promise.allSettled([
    getBatteryLevel(),
    getBatteryState(),
  ]);
  return {
    batteryLevel: levelResult.status === 'fulfilled' ? levelResult.value : null,
    batteryState: stateResult.status === 'fulfilled' ? stateResult.value : null,
  };
}

// ─── Submit results in parallel ────────────────────────────────────────────
export async function submitResultsParallel(
  submitFunctions: Array<() => Promise<string>>
): Promise<{ success: number; failed: number }> {
  const results = await Promise.allSettled(submitFunctions.map(fn => fn()));
  return {
    success: results.filter(r => r.status === 'fulfilled').length,
    failed:  results.filter(r => r.status === 'rejected').length,
  };
}

// ─── Init sensors in parallel ──────────────────────────────────────────────
export async function initSensorsParallel(
  initFunctions: Array<() => Promise<void>>
): Promise<void> {
  await Promise.allSettled(initFunctions.map(fn => fn()));
}
