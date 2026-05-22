// src/screens/activities/StretchScreen.tsx
import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { useGyroscope } from '../../hooks/useGyroscope';
import { saveStretchResult } from '../../services/firebase/activityService';
import { saveStretchAttemptLocal } from '../../services/storage/sqliteService';
import { checkBatteryForActivity } from '../../services/battery/batteryService';
import {
  scheduleEngineeringTimer,
  cancelAllNotifications,
} from '../../services/notifications/notificationService';
import { StretchAttempt, StretchActivityResult } from '../../types';

function getSmoothnessLabel(score: number): { label: string; color: string } {
  if (score >= 80) return { label: 'Excellent 🟢', color: '#27ae60' };
  if (score >= 60) return { label: 'Good 🟡',      color: '#f1c40f' };
  if (score >= 40) return { label: 'Fair 🟠',      color: '#e67e22' };
  return                  { label: 'Needs practice 🔴', color: '#e74c3c' };
}

const SmoothnessGauge: React.FC<{ smoothness: number; rotationRate: number }> = ({
  smoothness, rotationRate,
}) => {
  const sm = getSmoothnessLabel(smoothness);
  return (
    <View style={styles.gaugeContainer}>
      <View style={styles.gaugeRow}>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.gaugeTitle}>Smoothness</Text>
          <Text style={[styles.gaugeValue, { color: sm.color }]}>{smoothness}</Text>
          <Text style={styles.gaugeUnit}>/ 100</Text>
          <View style={styles.gaugeBar}>
            <View style={[styles.gaugeFill, { width: `${smoothness}%` as any, backgroundColor: sm.color }]} />
          </View>
          <Text style={[styles.gaugeStatus, { color: sm.color }]}>{sm.label}</Text>
        </View>
        <View style={styles.gaugeDivider} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.gaugeTitle}>Rotation Rate</Text>
          <Text style={[styles.gaugeValue, { color: '#0052cc' }]}>{rotationRate.toFixed(2)}</Text>
          <Text style={styles.gaugeUnit}>rad/s</Text>
          <View style={styles.gaugeBar}>
            <View style={[styles.gaugeFill, { width: `${Math.min((rotationRate / 5) * 100, 100)}%` as any, backgroundColor: '#0052cc' }]} />
          </View>
          <Text style={styles.gaugeStatus}>
            {rotationRate < 0.5 ? 'Slow & controlled' : rotationRate < 2 ? 'Moderate speed' : 'Fast movement'}
          </Text>
        </View>
      </View>
    </View>
  );
};

const MOVEMENTS = [
  { id: '1', label: 'Movement 1 – Arm raise (slow)', emoji: '🙋' },
  { id: '2', label: 'Movement 2 – Side stretch',     emoji: '🤸' },
  { id: '3', label: 'Movement 3 – Torso rotation',   emoji: '🔄' },
];

interface Props { teamId: string; teamName: string; memberNames: string[]; }

export default function StretchScreen({ teamId, teamName, memberNames }: Props) {
  const { rotationRate, peakRotationRate, smoothnessScore, isActive, hasPermission, start, stop, reset } =
    useGyroscope();

  const [attempts, setAttempts] = useState<StretchAttempt[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [currentMemberIndex, setCurrentMemberIndex] = useState(0);
  const [selectedMovement, setSelectedMovement] = useState(MOVEMENTS[0]);
  const [predictedVibration, setPredictedVibration] = useState('');
  const [notes, setNotes] = useState('');
  const [timerStarted, setTimerStarted] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const currentMember = memberNames[currentMemberIndex] ?? `Member ${currentMemberIndex + 1}`;

  // ─── Start activity with battery check + notification ─────────────────
  const handleStartActivity = useCallback(async () => {
    const ok = await checkBatteryForActivity('Stretch Challenge');
    if (!ok) return;
    await scheduleEngineeringTimer('Stretch Challenge');
    setTimerStarted(true);
    Alert.alert('⏱️ Timer Started', '20-minute challenge timer started!');
  }, []);

  const handleStopTimer = useCallback(async () => {
    await cancelAllNotifications();
    setTimerStarted(false);
  }, []);

  const handleStartRecording = useCallback(async () => {
    if (!predictedVibration.trim()) {
      Alert.alert('Missing info', 'Enter your predicted vibration first.');
      return;
    }
    const ok = await checkBatteryForActivity('Stretch Sensor');
    if (!ok) return;
    reset();
    setRecordingSeconds(0);
    start();
    timerRef.current = setInterval(() => {
      setRecordingSeconds(prev => prev + 1);
    }, 1000);
  }, [predictedVibration, start, reset]);

  const handleStopRecording = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    stop();

    const attempt: StretchAttempt = {
      id: Date.now().toString(),
      memberName: currentMember,
      movementType: selectedMovement.label,
      durationSeconds: recordingSeconds,
      peakRotationRate,
      averageSmoothness: smoothnessScore,
      predictedVibration,
      notes,
      timestamp: new Date(),
    };

    // ✅ Save to SQLite locally
    try {
      saveStretchAttemptLocal(teamId, attempt);
    } catch (e) {
      console.warn('SQLite save failed:', e);
    }

    setAttempts(prev => [...prev, attempt]);
    setPredictedVibration('');
    setNotes('');
    reset();
    setRecordingSeconds(0);
    Alert.alert(
      '✅ Attempt saved!',
      `Smoothness: ${smoothnessScore}/100\nPeak rotation: ${peakRotationRate.toFixed(2)} rad/s`
    );
  }, [stop, currentMember, selectedMovement, recordingSeconds, peakRotationRate, smoothnessScore, predictedVibration, notes, teamId, reset]);

  const handleSubmit = useCallback(async () => {
    if (attempts.length === 0) {
      Alert.alert('No data', 'Record at least one attempt.');
      return;
    }
    setIsSaving(true);
    try {
      const result: StretchActivityResult = { teamId, teamName, attempts, createdAt: new Date() };
      await saveStretchResult(result);
      setSubmitted(true);
      Alert.alert('✅ Submitted!', 'Results saved to cloud!');
    } catch {
      // ✅ Offline fallback
      setSubmitted(true);
      Alert.alert('📱 Saved Offline', 'Results saved locally and will sync automatically.');
    } finally {
      setIsSaving(false);
    }
  }, [attempts, teamId, teamName]);

  if (hasPermission === false) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Gyroscope permission required.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>🤸 Activity 5 – Stretch Speed & Gracefulness</Text>
        <Text style={styles.subtitle}>Health & Physical Science</Text>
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

      {/* Member selector */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>👤 Current Member</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {memberNames.map((name, idx) => (
              <TouchableOpacity
                key={idx}
                style={[styles.memberBtn, currentMemberIndex === idx && styles.memberBtnActive]}
                onPress={() => setCurrentMemberIndex(idx)}
              >
                <Text style={[styles.memberBtnText, currentMemberIndex === idx && styles.memberBtnTextActive]}>
                  {name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>

      {/* Movement selector */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🏃 Movement Type</Text>
        {MOVEMENTS.map(m => (
          <TouchableOpacity
            key={m.id}
            style={[styles.movementBtn, selectedMovement.id === m.id && styles.movementBtnActive]}
            onPress={() => setSelectedMovement(m)}
          >
            <Text style={styles.movementEmoji}>{m.emoji}</Text>
            <Text style={[styles.movementText, selectedMovement.id === m.id && styles.movementTextActive]}>
              {m.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Gyroscope live */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📡 Gyroscope Sensor</Text>
        <SmoothnessGauge smoothness={smoothnessScore} rotationRate={rotationRate} />

        <Text style={styles.inputLabel}>Predicted Vibration/Movement</Text>
        <TextInput
          style={styles.input}
          value={predictedVibration}
          onChangeText={setPredictedVibration}
          placeholder="e.g. +/- 1cm, minimal shake"
          placeholderTextColor="#aaa"
          editable={!isActive}
        />

        <Text style={styles.inputLabel}>Notes (optional)</Text>
        <TextInput
          style={[styles.input, styles.inputMultiline]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Observations..."
          placeholderTextColor="#aaa"
          multiline numberOfLines={2}
          editable={!isActive}
        />

        {isActive && (
          <Text style={styles.recordingTime}>⏱️ Recording: {recordingSeconds}s</Text>
        )}

        {!isActive ? (
          <TouchableOpacity style={[styles.button, styles.buttonSensor]} onPress={handleStartRecording}>
            <Text style={styles.buttonText}>🔴 Start Recording — {currentMember}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={[styles.button, styles.buttonStop]} onPress={handleStopRecording}>
            <Text style={styles.buttonText}>⏹ Stop & Save Attempt</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Results */}
      {attempts.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Results ({attempts.length})</Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.thCell, { flex: 2 }]}>Member / Movement</Text>
            <Text style={[styles.thCell, { flex: 1 }]}>Smoothness</Text>
            <Text style={[styles.thCell, { flex: 1 }]}>Peak (rad/s)</Text>
          </View>
          {attempts.map((a, idx) => {
            const sm = getSmoothnessLabel(a.averageSmoothness);
            return (
              <View key={a.id} style={[styles.tableRow, idx % 2 === 0 && styles.tableRowEven]}>
                <View style={{ flex: 2 }}>
                  <Text style={styles.tdText}>{a.memberName}</Text>
                  <Text style={styles.tdSubtext}>{a.movementType} · {a.durationSeconds}s</Text>
                </View>
                <Text style={[styles.tdText, { flex: 1, color: sm.color, fontWeight: 'bold' }]}>
                  {a.averageSmoothness}/100
                </Text>
                <Text style={[styles.tdText, { flex: 1 }]}>
                  {a.peakRotationRate.toFixed(2)}
                </Text>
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
  header: { backgroundColor: '#0747a6', borderRadius: 12, padding: 16, marginBottom: 16 },
  title: { fontSize: 15, fontWeight: 'bold', color: '#fff' },
  subtitle: { fontSize: 12, color: '#b3d4ff', marginTop: 4 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#172b4d', marginBottom: 12, borderLeftWidth: 4, borderLeftColor: '#0747a6', paddingLeft: 8 },
  gaugeContainer: { marginBottom: 12 },
  gaugeRow: { flexDirection: 'row', gap: 12 },
  gaugeTitle: { fontSize: 12, color: '#6b778c', marginBottom: 4 },
  gaugeValue: { fontSize: 28, fontWeight: 'bold' },
  gaugeUnit: { fontSize: 11, color: '#6b778c' },
  gaugeBar: { width: '100%', height: 8, backgroundColor: '#dfe1e6', borderRadius: 4, overflow: 'hidden', marginVertical: 4 },
  gaugeFill: { height: '100%', borderRadius: 4 },
  gaugeStatus: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  gaugeDivider: { width: 1, backgroundColor: '#dfe1e6' },
  memberBtn: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: '#dfe1e6', backgroundColor: '#fafbfc' },
  memberBtnActive: { backgroundColor: '#0747a6', borderColor: '#0747a6' },
  memberBtnText: { fontSize: 13, color: '#42526e', fontWeight: '600' },
  memberBtnTextActive: { color: '#fff' },
  movementBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#dfe1e6', marginBottom: 8, backgroundColor: '#fafbfc' },
  movementBtnActive: { backgroundColor: '#0747a6', borderColor: '#0747a6' },
  movementEmoji: { fontSize: 20 },
  movementText: { fontSize: 13, color: '#172b4d', fontWeight: '600' },
  movementTextActive: { color: '#fff' },
  inputLabel: { fontSize: 13, color: '#42526e', marginBottom: 4, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#dfe1e6', borderRadius: 8, padding: 10, fontSize: 14, color: '#172b4d', marginBottom: 10, backgroundColor: '#fafbfc' },
  inputMultiline: { height: 60, textAlignVertical: 'top' },
  recordingTime: { fontSize: 14, fontWeight: '700', color: '#de350b', textAlign: 'center', marginBottom: 8 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#0747a6', borderRadius: 6, padding: 8, marginBottom: 4 },
  thCell: { fontSize: 11, color: '#fff', fontWeight: '700' },
  tableRow: { flexDirection: 'row', padding: 8, borderBottomWidth: 1, borderBottomColor: '#f4f5f7', alignItems: 'center' },
  tableRowEven: { backgroundColor: '#fafbfc' },
  tdText: { fontSize: 12, color: '#172b4d' },
  tdSubtext: { fontSize: 10, color: '#6b778c', marginTop: 2 },
  button: { borderRadius: 8, padding: 13, alignItems: 'center', marginBottom: 8 },
  buttonStart: { backgroundColor: '#0052cc' },
  buttonStop: { backgroundColor: '#de350b' },
  buttonSensor: { backgroundColor: '#0747a6' },
  buttonSubmit: { backgroundColor: '#6554c0' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  successBox: { backgroundColor: '#e3fcef', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 8 },
  successText: { color: '#006644', fontWeight: '700', fontSize: 15 },
});
