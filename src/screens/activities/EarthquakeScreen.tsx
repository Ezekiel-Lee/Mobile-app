// src/screens/activities/EarthquakeScreen.tsx
import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator, Animated,
} from 'react-native';
import { useAccelerometer } from '../../hooks/useAccelerometer';
import { saveEarthquakeResult } from '../../services/firebase/activityService';
import { saveEarthquakeDesignLocal } from '../../services/storage/sqliteService';
import { checkBatteryForActivity } from '../../services/battery/batteryService';
import {
  scheduleEngineeringTimer,
  cancelAllNotifications,
} from '../../services/notifications/notificationService';
import { EarthquakeDesign, EarthquakeActivityResult } from '../../types';

function getVibrationLabel(magnitude: number): { label: string; color: string } {
  if (magnitude < 0.05) return { label: 'Stable 🟢',       color: '#27ae60' };
  if (magnitude < 0.2)  return { label: 'Minor vibration 🟡', color: '#f1c40f' };
  if (magnitude < 0.5)  return { label: 'Moderate 🟠',     color: '#e67e22' };
  if (magnitude < 1.0)  return { label: 'Strong 🔴',        color: '#e74c3c' };
  return                       { label: 'Very strong 🚨',   color: '#c0392b' };
}

const VibrationMeter: React.FC<{ magnitude: number; peak: number }> = ({ magnitude, peak }) => {
  const vib = getVibrationLabel(magnitude);
  const percentage = Math.min((magnitude / 2) * 100, 100);
  const peakPercentage = Math.min((peak / 2) * 100, 100);
  return (
    <View style={styles.meterContainer}>
      <View style={styles.meterRow}>
        <Text style={styles.meterLabel}>Live</Text>
        <Text style={[styles.meterValue, { color: vib.color }]}>{magnitude.toFixed(3)} g</Text>
      </View>
      <View style={styles.meterBar}>
        <View style={[styles.meterFill, { width: `${percentage}%` as any, backgroundColor: vib.color }]} />
      </View>
      <Text style={[styles.meterStatus, { color: vib.color }]}>{vib.label}</Text>
      <View style={[styles.meterRow, { marginTop: 8 }]}>
        <Text style={styles.meterLabel}>Peak this session</Text>
        <Text style={[styles.meterValue, { color: '#e74c3c' }]}>{peak.toFixed(3)} g</Text>
      </View>
      <View style={styles.meterBar}>
        <View style={[styles.meterFill, { width: `${peakPercentage}%` as any, backgroundColor: '#e74c3c' }]} />
      </View>
    </View>
  );
};

interface Props { teamId: string; teamName: string; }
const MAX_DESIGNS = 3;

export default function EarthquakeScreen({ teamId, teamName }: Props) {
  const { magnitude, peakMagnitude, isActive, hasPermission, start, stop, resetPeak } =
    useAccelerometer(60);

  const [designs, setDesigns] = useState<EarthquakeDesign[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [timerStarted, setTimerStarted] = useState(false);
  const [form, setForm] = useState({
    designName: '',
    foldCount: '',
    pillarCount: '',
    predictedMovement: '',
    notes: '',
  });

  const updateForm = (field: string, value: string) =>
    setForm(prev => ({ ...prev, [field]: value }));

  // ─── Start activity with battery check + notification ─────────────────
  const handleStartActivity = useCallback(async () => {
    const ok = await checkBatteryForActivity('Earthquake Challenge');
    if (!ok) return;
    await scheduleEngineeringTimer('Earthquake Challenge');
    setTimerStarted(true);
    Alert.alert('⏱️ Timer Started', '20-minute challenge timer started!');
  }, []);

  const handleStopTimer = useCallback(async () => {
    await cancelAllNotifications();
    setTimerStarted(false);
  }, []);

  const handleStartSensor = useCallback(async () => {
    const ok = await checkBatteryForActivity('Earthquake Sensor');
    if (!ok) return;
    resetPeak();
    start();
  }, [start, resetPeak]);

  const handleSaveDesign = useCallback(() => {
    if (!form.designName.trim()) {
      Alert.alert('Missing info', 'Please enter a design name.');
      return;
    }
    if (!form.predictedMovement.trim()) {
      Alert.alert('Missing info', 'Please enter your predicted movement.');
      return;
    }
    if (designs.length >= MAX_DESIGNS) {
      Alert.alert('Max reached', `Maximum ${MAX_DESIGNS} designs.`);
      return;
    }

    stop();

    const newDesign: EarthquakeDesign = {
      id: Date.now().toString(),
      designName: form.designName.trim(),
      foldCount: Number(form.foldCount) || 0,
      pillarCount: Number(form.pillarCount) || 0,
      predictedMovement: form.predictedMovement.trim(),
      peakMagnitude: peakMagnitude > 0 ? peakMagnitude : null,
      notes: form.notes.trim(),
      wasRight: null,
    };

    // ✅ Save to SQLite locally
    try {
      saveEarthquakeDesignLocal(teamId, newDesign);
    } catch (e) {
      console.warn('SQLite save failed:', e);
    }

    setDesigns(prev => [...prev, newDesign]);
    setForm({ designName: '', foldCount: '', pillarCount: '', predictedMovement: '', notes: '' });
    resetPeak();
    Alert.alert('✅ Design saved!', `Peak magnitude: ${peakMagnitude.toFixed(3)} g`);
  }, [form, designs.length, peakMagnitude, stop, resetPeak, teamId]);

  const toggleWasRight = useCallback((id: string, value: boolean) => {
    setDesigns(prev => prev.map(d => d.id === id ? { ...d, wasRight: value } : d));
  }, []);

  const handleSubmit = useCallback(async () => {
    if (designs.length === 0) {
      Alert.alert('No data', 'Record at least one design.');
      return;
    }
    setIsSaving(true);
    try {
      const result: EarthquakeActivityResult = { teamId, teamName, designs, createdAt: new Date() };
      await saveEarthquakeResult(result);
      setSubmitted(true);
      Alert.alert('✅ Submitted!', 'Results saved to cloud!');
    } catch {
      // ✅ Offline fallback
      setSubmitted(true);
      Alert.alert('📱 Saved Offline', 'Results saved locally and will sync automatically.');
    } finally {
      setIsSaving(false);
    }
  }, [designs, teamId, teamName]);

  if (hasPermission === false) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Sensor permission required.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>🏗️ Activity 4 – Earthquake-Resistant Structure</Text>
        <Text style={styles.subtitle}>Engineering Science</Text>
      </View>

      {/* Timer */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>⏱️ Challenge Timer</Text>
        {!timerStarted ? (
          <TouchableOpacity style={[styles.button, styles.buttonStart]} onPress={handleStartActivity}>
            <Text style={styles.buttonText}>▶️ Start 20-min Timer</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={[styles.button, styles.buttonStop]} onPress={handleStopTimer}>
            <Text style={styles.buttonText}>⏹ Stop Timer</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Instructions */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📋 Instructions</Text>
        {[
          '1. Build a structure using paper/cardboard folds and pillars.',
          '2. Enter design name, fold count, pillar count, and predicted movement.',
          '3. Place the phone flat on top of your structure.',
          '4. Tap Start Sensor, then shake the table to simulate an earthquake.',
          '5. Tap Save Design to record the peak vibration magnitude.',
          '6. Repeat for up to 3 designs and compare which resists best.',
        ].map((s, i) => <Text key={i} style={styles.instructionText}>{s}</Text>)}
      </View>

      {/* Live Sensor */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📡 Live Accelerometer (60Hz)</Text>
        <VibrationMeter magnitude={magnitude} peak={peakMagnitude} />
        <View style={styles.sensorBtnRow}>
          {!isActive ? (
            <TouchableOpacity style={[styles.button, styles.buttonSensor, { flex: 1 }]} onPress={handleStartSensor}>
              <Text style={styles.buttonText}>▶️ Start Sensor</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.button, styles.buttonStop, { flex: 1 }]} onPress={stop}>
              <Text style={styles.buttonText}>⏹ Stop Sensor</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.resetBtn} onPress={resetPeak}>
            <Text style={styles.resetText}>↺</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Design Form */}
      {designs.length < MAX_DESIGNS && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Design {designs.length + 1}/{MAX_DESIGNS}</Text>

          <Text style={styles.inputLabel}>Design Name</Text>
          <TextInput style={styles.input} value={form.designName}
            onChangeText={v => updateForm('designName', v)}
            placeholder="e.g. 4 folds + 4 pillars" placeholderTextColor="#aaa" />

          <View style={styles.rowInputs}>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Fold Count</Text>
              <TextInput style={styles.input} value={form.foldCount}
                onChangeText={v => updateForm('foldCount', v)}
                keyboardType="numeric" placeholder="e.g. 4" placeholderTextColor="#aaa" />
            </View>
            <View style={{ width: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Pillar Count</Text>
              <TextInput style={styles.input} value={form.pillarCount}
                onChangeText={v => updateForm('pillarCount', v)}
                keyboardType="numeric" placeholder="e.g. 4" placeholderTextColor="#aaa" />
            </View>
          </View>

          <Text style={styles.inputLabel}>Predicted Movement</Text>
          <TextInput style={styles.input} value={form.predictedMovement}
            onChangeText={v => updateForm('predictedMovement', v)}
            placeholder="e.g. +/- 1cm" placeholderTextColor="#aaa" />

          <Text style={styles.inputLabel}>Notes (optional)</Text>
          <TextInput style={[styles.input, styles.inputMultiline]} value={form.notes}
            onChangeText={v => updateForm('notes', v)}
            placeholder="Observations..." placeholderTextColor="#aaa" multiline numberOfLines={2} />

          <TouchableOpacity style={[styles.button, styles.buttonSave]} onPress={handleSaveDesign}>
            <Text style={styles.buttonText}>💾 Save Design (Peak: {peakMagnitude.toFixed(3)} g)</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Results */}
      {designs.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Results ({designs.length}/{MAX_DESIGNS})</Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.thCell, { flex: 2 }]}>Design</Text>
            <Text style={[styles.thCell, { flex: 1 }]}>Folds/Pillars</Text>
            <Text style={[styles.thCell, { flex: 1 }]}>Peak (g)</Text>
            <Text style={[styles.thCell, { flex: 1 }]}>Rating</Text>
          </View>
          {designs.map((d, idx) => {
            const vib = getVibrationLabel(d.peakMagnitude ?? 0);
            return (
              <View key={d.id} style={[styles.tableRow, idx % 2 === 0 && styles.tableRowEven]}>
                <View style={{ flex: 2 }}>
                  <Text style={styles.tdText}>{d.designName}</Text>
                  <Text style={styles.tdSubtext}>Predicted: {d.predictedMovement}</Text>
                </View>
                <Text style={[styles.tdText, { flex: 1 }]}>{d.foldCount}F / {d.pillarCount}P</Text>
                <Text style={[styles.tdText, { flex: 1, fontWeight: 'bold', color: vib.color }]}>
                  {d.peakMagnitude?.toFixed(3) ?? '—'}
                </Text>
                <Text style={[styles.tdText, { flex: 1, color: vib.color }]}>{vib.label}</Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Submit */}
      {!submitted ? (
        <TouchableOpacity style={[styles.button, styles.buttonSubmit]} onPress={handleSubmit} disabled={isSaving}>
          {isSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>✅ Submit to Cloud</Text>}
        </TouchableOpacity>
      ) : (
        <View style={styles.successBox}><Text style={styles.successText}>✅ Results Saved!</Text></View>
      )}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f5f7' },
  content: { padding: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: '#e74c3c', fontSize: 16 },
  header: { backgroundColor: '#403294', borderRadius: 12, padding: 16, marginBottom: 16 },
  title: { fontSize: 15, fontWeight: 'bold', color: '#fff' },
  subtitle: { fontSize: 12, color: '#c0b6f2', marginTop: 4 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#172b4d', marginBottom: 12, borderLeftWidth: 4, borderLeftColor: '#403294', paddingLeft: 8 },
  instructionText: { fontSize: 13, color: '#42526e', marginBottom: 6, lineHeight: 20 },
  meterContainer: { marginBottom: 12 },
  meterRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  meterLabel: { fontSize: 12, color: '#6b778c' },
  meterValue: { fontSize: 16, fontWeight: 'bold' },
  meterBar: { height: 8, backgroundColor: '#dfe1e6', borderRadius: 4, overflow: 'hidden', marginBottom: 4 },
  meterFill: { height: '100%', borderRadius: 4 },
  meterStatus: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  sensorBtnRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  resetBtn: { width: 46, height: 46, borderRadius: 8, backgroundColor: '#dfe1e6', alignItems: 'center', justifyContent: 'center' },
  resetText: { fontSize: 18, color: '#42526e', fontWeight: '700' },
  inputLabel: { fontSize: 13, color: '#42526e', marginBottom: 4, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#dfe1e6', borderRadius: 8, padding: 10, fontSize: 14, color: '#172b4d', marginBottom: 10, backgroundColor: '#fafbfc' },
  inputMultiline: { height: 60, textAlignVertical: 'top' },
  rowInputs: { flexDirection: 'row' },
  tableHeader: { flexDirection: 'row', backgroundColor: '#403294', borderRadius: 6, padding: 8, marginBottom: 4 },
  thCell: { fontSize: 11, color: '#fff', fontWeight: '700' },
  tableRow: { flexDirection: 'row', padding: 8, borderBottomWidth: 1, borderBottomColor: '#f4f5f7', alignItems: 'center' },
  tableRowEven: { backgroundColor: '#fafbfc' },
  tdText: { fontSize: 12, color: '#172b4d' },
  tdSubtext: { fontSize: 10, color: '#6b778c', marginTop: 2 },
  button: { borderRadius: 8, padding: 13, alignItems: 'center', marginBottom: 8 },
  buttonStart: { backgroundColor: '#0052cc' },
  buttonStop: { backgroundColor: '#de350b' },
  buttonSensor: { backgroundColor: '#403294' },
  buttonSave: { backgroundColor: '#00875a' },
  buttonSubmit: { backgroundColor: '#6554c0' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  successBox: { backgroundColor: '#e3fcef', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 8 },
  successText: { color: '#006644', fontWeight: '700', fontSize: 15 },
});
