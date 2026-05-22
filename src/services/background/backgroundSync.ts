// src/services/background/backgroundSync.ts
import * as TaskManager from 'expo-task-manager';
import * as BackgroundFetch from 'expo-background-fetch';
import {
  getUnsyncedParachuteAttempts, markParachuteAttemptSynced,
  getUnsyncedSoundMeasurements, markSoundMeasurementSynced,
  getUnsyncedFanDesigns, markFanDesignSynced,
  getUnsyncedEarthquakeDesigns, markEarthquakeDesignSynced,
  getUnsyncedStretchAttempts, markStretchAttemptSynced,
  getUnsyncedReactionAttempts, markReactionAttemptSynced,
  getUnsyncedBreathingAttempts, markBreathingAttemptSynced,
  getTeamLocal,
} from '../storage/sqliteService';
import {
  saveParachuteResult, saveSoundResult, saveHandFanResult,
  saveEarthquakeResult, saveStretchResult,
  saveReactionResult, saveBreathingResult,
} from '../firebase/activityService';
import { shouldSyncNow } from '../battery/batteryService';

const SYNC_TASK_NAME = 'STEMM_BACKGROUND_SYNC';

TaskManager.defineTask(SYNC_TASK_NAME, async () => {
  try {
    const team = getTeamLocal();
    if (!team) return BackgroundFetch.BackgroundFetchResult.NoData;

    // Check battery before syncing
    const canSync = await shouldSyncNow();
    if (!canSync) return BackgroundFetch.BackgroundFetchResult.NoData;

    let didSync = false;

    // Parallel sync for all 7 activities
    const syncTasks = [
      async () => {
        const items = getUnsyncedParachuteAttempts();
        if (items.length === 0) return;
        await saveParachuteResult({ teamId: team.id, teamName: team.teamName, attempts: items, createdAt: new Date() });
        items.forEach(a => markParachuteAttemptSynced(a.id));
        didSync = true;
      },
      async () => {
        const items = getUnsyncedSoundMeasurements();
        if (items.length === 0) return;
        await saveSoundResult({ teamId: team.id, teamName: team.teamName, measurements: items, createdAt: new Date() });
        items.forEach(m => markSoundMeasurementSynced(m.id));
        didSync = true;
      },
      async () => {
        const items = getUnsyncedFanDesigns();
        if (items.length === 0) return;
        await saveHandFanResult({ teamId: team.id, teamName: team.teamName, designs: items, createdAt: new Date() });
        items.forEach(d => markFanDesignSynced(d.id));
        didSync = true;
      },
      async () => {
        const items = getUnsyncedEarthquakeDesigns();
        if (items.length === 0) return;
        await saveEarthquakeResult({ teamId: team.id, teamName: team.teamName, designs: items, createdAt: new Date() });
        items.forEach(d => markEarthquakeDesignSynced(d.id));
        didSync = true;
      },
      async () => {
        const items = getUnsyncedStretchAttempts();
        if (items.length === 0) return;
        await saveStretchResult({ teamId: team.id, teamName: team.teamName, attempts: items, createdAt: new Date() });
        items.forEach(a => markStretchAttemptSynced(a.id));
        didSync = true;
      },
      async () => {
        const items = getUnsyncedReactionAttempts();
        if (items.length === 0) return;
        await saveReactionResult({ teamId: team.id, teamName: team.teamName, attempts: items, createdAt: new Date() });
        items.forEach(a => markReactionAttemptSynced(a.id));
        didSync = true;
      },
      async () => {
        const items = getUnsyncedBreathingAttempts();
        if (items.length === 0) return;
        await saveBreathingResult({ teamId: team.id, teamName: team.teamName, attempts: items, createdAt: new Date() });
        items.forEach(a => markBreathingAttemptSynced(a.id));
        didSync = true;
      },
    ];

    // Run all 7 sync tasks in parallel
    await Promise.allSettled(syncTasks.map(task => task()));

    return didSync
      ? BackgroundFetch.BackgroundFetchResult.NewData
      : BackgroundFetch.BackgroundFetchResult.NoData;
  } catch (error) {
    console.error('Background sync failed:', error);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export async function registerBackgroundSync(): Promise<void> {
  const status = await BackgroundFetch.getStatusAsync();
  if (
    status === BackgroundFetch.BackgroundFetchStatus.Restricted ||
    status === BackgroundFetch.BackgroundFetchStatus.Denied
  ) return;
  const isRegistered = await TaskManager.isTaskRegisteredAsync(SYNC_TASK_NAME);
  if (!isRegistered) {
    await BackgroundFetch.registerTaskAsync(SYNC_TASK_NAME, {
      minimumInterval: 15 * 60,
      stopOnTerminate: false,
      startOnBoot: true,
    });
  }
}

export async function unregisterBackgroundSync(): Promise<void> {
  const isRegistered = await TaskManager.isTaskRegisteredAsync(SYNC_TASK_NAME);
  if (isRegistered) await BackgroundFetch.unregisterTaskAsync(SYNC_TASK_NAME);
}
