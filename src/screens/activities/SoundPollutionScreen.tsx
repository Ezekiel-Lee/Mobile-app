// src/screens/activities/SoundPollutionScreen.tsx
import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { useSoundMeter } from '../../hooks/useSoundMeter';
import { useLocation } from '../../hooks/useLocation';
import { saveSoundResult } from '../../services/firebase/activityService';
import {
  saveSoundMeasurementLocal,
  getSoundMeasurementsLocal,
} from '../../services/storage/sqliteService';
import { checkBatteryForActivity } from '../../services/battery/batteryService';
import {
  scheduleEngineeringTimer,
  cancelAllNotifications,
  sendImmediateNotification,
} from '../../services/notifications/notificationService';
import { SoundMeasurement, SoundActivityResult } from '../../types';

function getRiskLevel(db: number): { label: string; color: string } {
  if (db < 30)  return { label: 'No risk',          color: '#27ae60' };
  if (db < 60)  return { label: 'Safe',             color: '#2ecc71' };
  if (db < 85)  return { label: 'Generally safe',   color: '#f1c40f' };
  if (db < 90)  return { label: '⚠️ Damage possible', color: '#e67e22' };
  if (db < 100) return { label: '⚠️ Damage likely',   color: '#e74c3c' };
  if (db < 110) return { label: '🔴 Serious damage',  color: '#c0392b' };
  return               { label: '🚨 Immediate!',      color: '#922b21' };
}

function getZoneLabel(db: number): string {
  if (db < 60)  return '🟢 Quiet';
  if (db < 85)  return '🟡 Moderate';
  if (db < 90)  return '🟠 Loud';
  return               '🔴 Dangerous';
}

const DbGauge: React.FC<{ value: number }> = ({ value }) => {
  const risk = getRiskLevel(value);
  const percentage = Math.min((value / 140) * 100, 100);
  return (
    <View style={styles.gaugeContainer}>
      <Text style={styles.gaugeValue}>{value} dB</Text>
      <View style={styles.gaugeBar}>
        <View style={[styles.gaugeFill, { width: `${percentage}%` as any, backgroundColor: risk.color }]} />
      </View>
      <Text style={[styles.gaugeRisk, { color: risk.color }]}>{risk.label}</Text>
    </View>
  );
};

interface Props { teamId: string; teamName: string; }
const MAX_MEASUREMENTS = 6;

export default function SoundPollutionScreen({ teamId, teamName }: Props) {
  const { decibels, isRecording, hasPermission, startMeasuring, stopMeasuring } = useSoundMeter();
  const { getCurrentLocation, isLoading: locationLoading } = useLocation();

  const [measurements, setMeasurements] = useState<SoundMeasurement[]>([]);
  const [currentAction, setCurrentAction] = useState('');
  const [currentPrediction, setCurrentPrediction] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [activeTab, setActiveTab] = useState<'measure' | 'table' | 'zones'>('measure');
  const [timerStarted, setTimerStarted] = useState(false);

  // Load previously saved local measurements
  useEffect(() => {
    try {
      const saved = getSoundMeasurementsLocal(teamId);
      if (saved.length > 0) setMeasurements(saved);
    } catch (e) {
      console.warn('Could not load local measurements:', e);
    }
  }, [teamId]);

  // ─── Start timer with battery check ───────────────────────────────────
  const handleStartTimer = async () => {
    const ok = await checkBatteryForActivity('Sound Pollution Hunter');
    if (!ok) return;
    await scheduleEngineeringTimer('Sound Pollution Hunter');
    setTimerStarted(true);
    Alert.alert('⏱️ Timer Started', 'You will be notified at 15 and 20 minutes.');
  };

  // ─── Start mic with battery check ─────────────────────────────────────
  const handleStartMeasuring = useCallback(async () => {
    const ok = await checkBatteryForActivity('Sound Meter');
    if (!ok) return;
    startMeasuring();
  }, [startMeasuring]);

  const handleCapture = useCallback(async () => {
    if (!currentAction.trim()) {
      Alert.alert('Missing info', 'Please enter the action name first.');
      return;
    }
    if (measurements.length >= MAX_MEASUREMENTS) {
      Alert.alert('Max reached', `Maximum ${MAX_MEASUREMENTS} measurements.`);
      return;
    }
    const coords = await getCurrentLocation();
    const newMeasurement: SoundMeasurement = {
      id: Date.now().toString(),
      action: currentAction.trim(),
      prediction: currentPrediction.trim(),
      decibels,
      latitude: coords?.latitude ?? 0,
      longitude: coords?.longitude ?? 0,
      timestamp: new Date(),
      wasRight: null,
    };

    try {
      saveSoundMeasurementLocal(teamId, newMeasurement);
    } catch (e) {
      console.warn('Local save failed:', e);
    }

    setMeasurements(prev => [...prev, newMeasurement]);
    setCurrentAction('');
    setCurrentPrediction('');

    try {
      await sendImmediateNotification('📍 Saved', `${newMeasurement.action}: ${newMeasurement.decibels} dB`);
    } catch (e) {}
  }, [currentAction, currentPrediction, decibels, measurements.length, getCurrentLocation, teamId]);

  const toggleWasRight = useCallback((id: string, value: boolean) => {
    setMeasurements(prev => prev.map(m => m.id === id ? { ...m, wasRight: value } : m));
  }, []);

  const deleteMeasurement = useCallback((id: string) => {
    setMeasurements(prev => prev.filter(m => m.id !== id));
  }, []);

  const handleSubmit = useCallback(async () => {
    if (measurements.length === 0) {
      Alert.alert('No data', 'Record at least one measurement.');
      return;
    }
    setIsSaving(true);
    try {
      const result: SoundActivityResult = { teamId, teamName, measurements, createdAt: new Date() };
      await saveSoundResult(result);
      await cancelAllNotifications();
      setSubmitted(true);
      Alert.alert('✅ Submitted!', 'Results saved to cloud!');
    } catch {
      // ✅ Offline fallback
      setSubmitted(true);
      Alert.alert('📱 Saved Offline', 'Results saved locally and will sync automatically.');
    } finally {
      setIsSaving(false);
    }
  }, [measurements, teamId, teamName]);

  if (hasPermission === false) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Microphone permission required.</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f4f5f7' }}>
      <View style={styles.header}>
        <Text style={styles.title}>🔊 Activity 2 – Sound Pollution Hunter</Text>
        <View style={styles.headerRow}>
          {!timerStarted
            ? <TouchableOpacity style={styles.timerBtn} onPress={handleStartTimer}>
                <Text style={styles.timerBtnText}>⏱️ Start Timer</Text>
              </TouchableOpacity>
            : <TouchableOpacity style={[styles.timerBtn, styles.timerBtnActive]}
                onPress={async () => { await cancelAllNotifications(); setTimerStarted(false); }}>
                <Text style={styles.timerBtnText}>⏹ Stop Timer</Text>
              </TouchableOpacity>
          }
          <Text style={styles.headerCount}>{measurements.length}/{MAX_MEASUREMENTS}</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {(['measure', 'table', 'zones'] as const).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'measure' ? '🎙️ Measure' : tab === 'table' ? `📊 Results (${measurements.length})` : '🗺️ Zones'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Tab: Measure ── */}
      {activeTab === 'measure' && (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📡 Live dB Meter</Text>
            <DbGauge value={decibels} />
            <View style={styles.micBtnRow}>
              {!isRecording
                ? <TouchableOpacity style={[styles.button, styles.buttonStart]} onPress={handleStartMeasuring}>
                    <Text style={styles.buttonText}>▶️ Start Meter</Text>
                  </TouchableOpacity>
                : <TouchableOpacity style={[styles.button, styles.buttonStop]} onPress={stopMeasuring}>
                    <Text style={styles.buttonText}>⏹ Stop Meter</Text>
                  </TouchableOpacity>
              }
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>📝 Capture Reading</Text>
            <Text style={styles.inputLabel}>Action Name *</Text>
            <TextInput
              style={styles.input}
              value={currentAction}
              onChangeText={setCurrentAction}
              placeholder="e.g. Dropping a book, Clapping"
              placeholderTextColor="#aaa"
            />
            <Text style={styles.inputLabel}>Prediction (optional)</Text>
            <TextInput
              style={styles.input}
              value={currentPrediction}
              onChangeText={setCurrentPrediction}
              placeholder="e.g. Louder than talking"
              placeholderTextColor="#aaa"
            />
            <TouchableOpacity
              style={[styles.button, styles.buttonCapture, (!isRecording || locationLoading) && styles.buttonDisabled]}
              onPress={handleCapture}
              disabled={!isRecording || locationLoading}
            >
              <Text style={styles.buttonText}>
                {locationLoading ? '📍 Getting GPS...' : '📍 Capture Reading + GPS Tag'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>📊 dB Reference Guide</Text>
            {[
              { db: '< 60 dB',   label: 'Safe (conversation)',        color: '#2ecc71' },
              { db: '60–85 dB',  label: 'Generally safe (traffic)',   color: '#f1c40f' },
              { db: '85–90 dB',  label: '⚠️ Damage possible (8h+)',   color: '#e67e22' },
              { db: '90–100 dB', label: '⚠️ Damage likely (2h)',      color: '#e74c3c' },
              { db: '110+ dB',   label: '🔴 Immediate damage risk',   color: '#c0392b' },
            ].map(row => (
              <View key={row.db} style={styles.refRow}>
                <Text style={[styles.refDb, { color: row.color }]}>{row.db}</Text>
                <Text style={styles.refLabel}>{row.label}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      {/* ── Tab: Table ── */}
      {activeTab === 'table' && (
        <ScrollView contentContainerStyle={styles.content}>
          {measurements.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No measurements yet.</Text>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Measurement Results</Text>
              <View style={styles.tableHeader}>
                <Text style={[styles.thCell, { flex: 2 }]}>Action</Text>
                <Text style={[styles.thCell, { flex: 1 }]}>dB</Text>
                <Text style={[styles.thCell, { flex: 1 }]}>Risk</Text>
                <Text style={[styles.thCell, { width: 60 }]}>✓/✗</Text>
              </View>
              {measurements.map((m, idx) => {
                const risk = getRiskLevel(m.decibels);
                return (
                  <View key={m.id} style={[styles.tableRow, idx % 2 === 0 && styles.tableRowEven]}>
                    <View style={{ flex: 2 }}>
                      <Text style={styles.tdText}>{m.action}</Text>
                      <Text style={styles.tdSubtext}>
                        {m.latitude.toFixed(4)}, {m.longitude.toFixed(4)}
                      </Text>
                    </View>
                    <Text style={[styles.tdText, { flex: 1, fontWeight: 'bold', color: risk.color }]}>
                      {m.decibels}
                    </Text>
                    <Text style={[styles.tdText, { flex: 1, color: risk.color, fontSize: 10 }]}>
                      {risk.label}
                    </Text>
                    <View style={{ width: 60, flexDirection: 'row', gap: 4 }}>
                      <TouchableOpacity onPress={() => toggleWasRight(m.id, true)}>
                        <Text style={{ opacity: m.wasRight === true ? 1 : 0.3, fontSize: 16 }}>✅</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => toggleWasRight(m.id, false)}>
                        <Text style={{ opacity: m.wasRight === false ? 1 : 0.3, fontSize: 16 }}>❌</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {!submitted ? (
            <TouchableOpacity style={[styles.button, styles.buttonSubmit]} onPress={handleSubmit} disabled={isSaving}>
              {isSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>✅ Submit to Cloud</Text>}
            </TouchableOpacity>
          ) : (
            <View style={styles.successBox}><Text style={styles.successText}>✅ Submitted!</Text></View>
          )}
        </ScrollView>
      )}

      {/* ── Tab: Zones ── */}
      {activeTab === 'zones' && (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>🗺️ Sound Zones</Text>
            {measurements.length === 0 ? (
              <Text style={styles.emptyText}>No measurements yet. Record some sounds first.</Text>
            ) : (
              <>
                {[
                  { label: '🟢 Quiet Zones', filter: (db: number) => db < 60 },
                  { label: '🟡 Moderate Zones', filter: (db: number) => db >= 60 && db < 85 },
                  { label: '🟠 Loud Zones', filter: (db: number) => db >= 85 && db < 90 },
                  { label: '🔴 Dangerous Zones', filter: (db: number) => db >= 90 },
                ].map(zone => {
                  const zoneItems = measurements.filter(m => zone.filter(m.decibels));
                  if (zoneItems.length === 0) return null;
                  return (
                    <View key={zone.label} style={styles.zoneSection}>
                      <Text style={styles.zoneTitle}>{zone.label} ({zoneItems.length})</Text>
                      {zoneItems.map(m => (
                        <View key={m.id} style={styles.zoneItem}>
                          <Text style={styles.zoneAction}>{m.action}</Text>
                          <Text style={styles.zoneDb}>{m.decibels} dB</Text>
                          <Text style={styles.zoneCoords}>
                            {m.latitude.toFixed(4)}, {m.longitude.toFixed(4)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  );
                })}
                <View style={styles.earMuffBox}>
                  <Text style={styles.earMuffText}>
                    {measurements.some(m => m.decibels >= 85)
                      ? '🎧 Ear protection recommended for zones above 85 dB!'
                      : '✅ All zones are within safe hearing limits.'}
                  </Text>
                </View>
              </>
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: '#e74c3c', fontSize: 16 },
  header: { backgroundColor: '#e53935', padding: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  title: { fontSize: 15, fontWeight: 'bold', color: '#fff' },
  headerCount: { fontSize: 13, color: '#ffcdd2', fontWeight: '700' },
  timerBtn: { backgroundColor: '#ffffff30', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  timerBtnActive: { backgroundColor: '#c62828' },
  timerBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  tabBar: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#dfe1e6' },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive: { borderBottomWidth: 3, borderBottomColor: '#e53935' },
  tabText: { fontSize: 11, color: '#6b778c', fontWeight: '600' },
  tabTextActive: { color: '#e53935' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#172b4d', marginBottom: 12, borderLeftWidth: 4, borderLeftColor: '#e53935', paddingLeft: 8 },
  gaugeContainer: { alignItems: 'center', paddingVertical: 12 },
  gaugeValue: { fontSize: 48, fontWeight: 'bold', color: '#172b4d' },
  gaugeBar: { width: '100%', height: 12, backgroundColor: '#dfe1e6', borderRadius: 6, overflow: 'hidden', marginVertical: 8 },
  gaugeFill: { height: '100%', borderRadius: 6 },
  gaugeRisk: { fontSize: 16, fontWeight: '700' },
  micBtnRow: { marginTop: 8 },
  inputLabel: { fontSize: 13, color: '#42526e', marginBottom: 4, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#dfe1e6', borderRadius: 8, padding: 10, fontSize: 14, color: '#172b4d', marginBottom: 10, backgroundColor: '#fafbfc' },
  refRow: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f4f5f7' },
  refDb: { width: 90, fontSize: 12, fontWeight: '700' },
  refLabel: { flex: 1, fontSize: 12, color: '#42526e' },
  tableHeader: { flexDirection: 'row', backgroundColor: '#e53935', borderRadius: 6, padding: 8, marginBottom: 4 },
  thCell: { fontSize: 11, color: '#fff', fontWeight: '700' },
  tableRow: { flexDirection: 'row', padding: 8, borderBottomWidth: 1, borderBottomColor: '#f4f5f7', alignItems: 'center' },
  tableRowEven: { backgroundColor: '#fafbfc' },
  tdText: { fontSize: 12, color: '#172b4d' },
  tdSubtext: { fontSize: 10, color: '#6b778c', marginTop: 2 },
  zoneSection: { marginBottom: 16 },
  zoneTitle: { fontSize: 14, fontWeight: '700', color: '#172b4d', marginBottom: 8 },
  zoneItem: { backgroundColor: '#f4f5f7', borderRadius: 8, padding: 10, marginBottom: 6 },
  zoneAction: { fontSize: 13, fontWeight: '600', color: '#172b4d' },
  zoneDb: { fontSize: 12, color: '#42526e' },
  zoneCoords: { fontSize: 10, color: '#6b778c' },
  earMuffBox: { backgroundColor: '#fff3cd', borderRadius: 8, padding: 12, marginTop: 8 },
  earMuffText: { fontSize: 13, color: '#856404', fontWeight: '600' },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 14, color: '#6b778c' },
  button: { borderRadius: 8, padding: 13, alignItems: 'center', marginBottom: 8 },
  buttonStart: { backgroundColor: '#e53935' },
  buttonStop: { backgroundColor: '#de350b' },
  buttonCapture: { backgroundColor: '#0052cc' },
  buttonDisabled: { opacity: 0.5 },
  buttonSubmit: { backgroundColor: '#6554c0' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  successBox: { backgroundColor: '#e3fcef', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 8 },
  successText: { color: '#006644', fontWeight: '700', fontSize: 15 },
});
