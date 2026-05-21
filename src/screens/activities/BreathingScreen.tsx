// src/screens/activities/BreathingScreen.tsx
import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator, Animated,
} from 'react-native';
import { useAccelerometer } from '../../hooks/useAccelerometer';
import { saveBreathingResult } from '../../services/firebase/activityService';
import { saveBreathingAttemptLocal } from '../../services/storage/sqliteService';
import { BreathingAttempt, BreathingActivityResult } from '../../types';

// ─── Breathing rate label ──────────────────────────────────────────────────
function getBreathingLabel(bpm: number): { label: string; color: string } {
  if (bpm < 8)  return { label: 'Very slow',  color: '#6b778c' };
  if (bpm < 12) return { label: 'Slow 🟢',    color: '#27ae60' };
  if (bpm < 20) return { label: 'Normal 🟢',  color: '#27ae60' };
  if (bpm < 30) return { label: 'Elevated 🟡', color: '#f1c40f' };
  return               { label: 'High 🔴',    color: '#e74c3c' };
}

// ─── Animated breathing circle ─────────────────────────────────────────────
const BreathingCircle: React.FC<{ magnitude: number; isRecording: boolean }> = ({
  magnitude, isRecording,
}) => {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!isRecording) return;
    // Pulse animation based on magnitude
    const size = 1 + Math.min(magnitude * 2, 0.5);
    Animated.spring(scale, {
      toValue: size,
      useNativeDriver: true,
      speed: 20,
      bounciness: 4,
    }).start();
  }, [magnitude, isRecording]);

  return (
    <View style={styles.circleContainer}>
      <Animated.View style={[styles.outerCircle, { transform: [{ scale }] }]}>
        <View style={styles.innerCircle}>
          <Text style={styles.circleValue}>{magnitude.toFixed(3)}</Text>
          <Text style={styles.circleUnit}>g</Text>
        </View>
      </Animated.View>
      <Text style={styles.circleHint}>
        {isRecording ? 'Breathe naturally...' : 'Place phone on chest'}
      </Text>
    </View>
  );
};

// ─── Main Screen ───────────────────────────────────────────────────────────
interface Props { teamId: string; teamName: string; memberNames: string[] }

const EXERCISES = [
  { id: 'rest',       label: 'Breathing at Rest',     emoji: '😌', instruction: 'Lie still or sit quietly. Place phone on chest.' },
  { id: 'jog',        label: 'After Jogging (1 min)', emoji: '🏃', instruction: 'Jog on the spot for 1 minute, then place phone on chest.' },
  { id: 'star_jumps', label: 'After 100 Star Jumps',  emoji: '⭐', instruction: 'Complete 100 star jumps, then place phone on chest.' },
];

const RECORDING_DURATION = 30; // seconds

export default function BreathingScreen({ teamId, teamName, memberNames }: Props) {
  const { magnitude, isActive, hasPermission, start, stop } = useAccelerometer(60);

  const [attempts, setAttempts] = useState<BreathingAttempt[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [activeTab, setActiveTab] = useState<'record' | 'results'>('record');
  const [currentMemberIndex, setCurrentMemberIndex] = useState(0);
  const [selectedExercise, setSelectedExercise] = useState(EXERCISES[0]);
  const [isRecording, setIsRecording] = useState(false);
  const [timeLeft, setTimeLeft] = useState(RECORDING_DURATION);
  const [predictedBpm, setPredictedBpm] = useState('');

  const currentMember = memberNames[currentMemberIndex] ?? `Member ${currentMemberIndex + 1}`;

  // Collect magnitude samples during recording
  const samplesRef = useRef<number[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const peaksRef = useRef<number[]>([]);
  const lastPeakTimeRef = useRef<number>(0);

  // Detect breath peaks from accelerometer
  useEffect(() => {
    if (!isRecording || !isActive) return;

    samplesRef.current.push(magnitude);

    // Peak detection: magnitude spike > 0.05g with 1s gap = one breath
    const now = Date.now();
    if (magnitude > 0.05 && (now - lastPeakTimeRef.current) > 1000) {
      peaksRef.current.push(now);
      lastPeakTimeRef.current = now;
    }
  }, [magnitude, isRecording, isActive]);

  const handleStartRecording = () => {
    if (!predictedBpm.trim()) {
      Alert.alert('Missing info', 'Enter your predicted breaths per minute first.');
      return;
    }

    samplesRef.current = [];
    peaksRef.current = [];
    lastPeakTimeRef.current = 0;
    setTimeLeft(RECORDING_DURATION);
    setIsRecording(true);
    start();

    let count = RECORDING_DURATION;
    timerRef.current = setInterval(() => {
      count--;
      setTimeLeft(count);
      if (count <= 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        handleStopRecording();
      }
    }, 1000);
  };

  const handleStopRecording = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    stop();
    setIsRecording(false);

    // Calculate BPM from detected peaks
    const peaks = peaksRef.current;
    const elapsed = RECORDING_DURATION - timeLeft || RECORDING_DURATION;
    const bpm = peaks.length > 0
      ? Math.round((peaks.length / elapsed) * 60)
      : 0;

    const attempt: BreathingAttempt = {
      id: Date.now().toString(),
      memberName: currentMember,
      exerciseType: selectedExercise.id,
      exerciseLabel: selectedExercise.label,
      predictedBpm: Number(predictedBpm),
      actualBpm: bpm,
      durationSeconds: elapsed,
      timestamp: new Date(),
    };

    try { saveBreathingAttemptLocal(teamId, attempt); } catch (e) {}
    setAttempts(prev => [...prev, attempt]);
    setPredictedBpm('');
    setActiveTab('results');
    Alert.alert(
      '✅ Recording Complete',
      `Breathing rate: ${bpm} breaths/min\nPredicted: ${predictedBpm} breaths/min`
    );
  }, [stop, timeLeft, currentMember, selectedExercise, predictedBpm, teamId]);

  const handleSubmit = useCallback(async () => {
    if (attempts.length === 0) {
      Alert.alert('No data', 'Record at least one breathing session.');
      return;
    }
    setIsSaving(true);
    try {
      const result: BreathingActivityResult = { teamId, teamName, attempts, createdAt: new Date() };
      await saveBreathingResult(result);
      setSubmitted(true);
      Alert.alert('✅ Submitted!', 'Results saved to cloud!');
    } catch {
      Alert.alert('Offline', 'Saved locally. Will sync when online.');
      setSubmitted(true);
    } finally {
      setIsSaving(false);
    }
  }, [attempts, teamId, teamName]);

  if (hasPermission === false) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Sensor permission required.</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f4f5f7' }}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>🫁 Activity 7 – Breathing Pace Trainer</Text>
        <Text style={styles.headerSub}>Medical Science</Text>
      </View>

      {/* Member selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        style={styles.memberScroll} contentContainerStyle={styles.memberScrollContent}>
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
      </ScrollView>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {(['record', 'results'] as const).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'record' ? '🫁 Record' : `📊 Results (${attempts.length})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Tab: Record ── */}
      {activeTab === 'record' && (
        <ScrollView contentContainerStyle={styles.content}>

          {/* Instructions */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📋 Instructions</Text>
            {[
              '1. Select the exercise type below.',
              '2. If exercise required, complete it first.',
              '3. Place phone gently on your chest.',
              '4. Enter your predicted breaths per minute.',
              '5. Tap "Start Recording" and breathe naturally for 30 seconds.',
              '6. Rotate through each team member.',
            ].map((step, i) => (
              <Text key={i} style={styles.instructionText}>{step}</Text>
            ))}
          </View>

          {/* Live sensor */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📡 Chest Movement Sensor — {currentMember}</Text>
            <BreathingCircle magnitude={magnitude} isRecording={isRecording} />
            {isRecording && (
              <View style={styles.timerBox}>
                <Text style={styles.timerText}>⏱️ {timeLeft}s remaining</Text>
                <View style={styles.timerBar}>
                  <View style={[styles.timerBarFill, { width: `${(timeLeft / RECORDING_DURATION) * 100}%` as any }]} />
                </View>
              </View>
            )}
          </View>

          {/* Exercise selector */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Select Exercise</Text>
            {EXERCISES.map(ex => (
              <TouchableOpacity
                key={ex.id}
                style={[styles.exerciseBtn, selectedExercise.id === ex.id && styles.exerciseBtnActive]}
                onPress={() => setSelectedExercise(ex)}
                disabled={isRecording}
              >
                <Text style={styles.exerciseEmoji}>{ex.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.exerciseLabel, selectedExercise.id === ex.id && styles.exerciseLabelActive]}>
                    {ex.label}
                  </Text>
                  <Text style={[styles.exerciseInstruction, selectedExercise.id === ex.id && { color: '#c1f0d8' }]}>
                    {ex.instruction}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          {/* Prediction + record */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Predicted Breaths per Minute</Text>
            <View style={styles.bpmInputRow}>
              <TouchableOpacity
                style={styles.bpmBtn}
                onPress={() => setPredictedBpm(prev => String(Math.max(0, Number(prev) - 1)))}
                disabled={isRecording}
              >
                <Text style={styles.bpmBtnText}>−</Text>
              </TouchableOpacity>
              <View style={styles.bpmDisplay}>
                <Text style={styles.bpmValue}>{predictedBpm || '—'}</Text>
                <Text style={styles.bpmUnit}>breaths/min</Text>
              </View>
              <TouchableOpacity
                style={styles.bpmBtn}
                onPress={() => setPredictedBpm(prev => String(Number(prev) + 1))}
                disabled={isRecording}
              >
                <Text style={styles.bpmBtnText}>+</Text>
              </TouchableOpacity>
            </View>

            {!isRecording
              ? <TouchableOpacity style={[styles.button, styles.buttonStart]} onPress={handleStartRecording}>
                  <Text style={styles.buttonText}>🔴 Start Recording (30s)</Text>
                </TouchableOpacity>
              : <TouchableOpacity style={[styles.button, styles.buttonStop]} onPress={handleStopRecording}>
                  <Text style={styles.buttonText}>⏹ Stop Early</Text>
                </TouchableOpacity>
            }
          </View>

          {/* Reference */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📊 Normal Breathing Rates</Text>
            {[
              { state: 'At rest (adult)',    range: '12–20 breaths/min', color: '#27ae60' },
              { state: 'Light exercise',     range: '20–30 breaths/min', color: '#f1c40f' },
              { state: 'Moderate exercise',  range: '30–40 breaths/min', color: '#e67e22' },
              { state: 'Intense exercise',   range: '40–60 breaths/min', color: '#e74c3c' },
            ].map(row => (
              <View key={row.state} style={styles.referenceRow}>
                <Text style={styles.referenceState}>{row.state}</Text>
                <Text style={[styles.referenceRange, { color: row.color }]}>{row.range}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      {/* ── Tab: Results ── */}
      {activeTab === 'results' && (
        <ScrollView contentContainerStyle={styles.content}>
          {attempts.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No recordings yet.</Text>
              <Text style={styles.emptySubtext}>Go to Record tab to start.</Text>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Results ({attempts.length})</Text>
              <View style={styles.tableHeader}>
                <Text style={[styles.thCell, { flex: 2 }]}>Member / Exercise</Text>
                <Text style={[styles.thCell, { flex: 1 }]}>Predicted</Text>
                <Text style={[styles.thCell, { flex: 1 }]}>Actual</Text>
                <Text style={[styles.thCell, { flex: 1 }]}>Status</Text>
              </View>
              {attempts.map((a, idx) => {
                const label = getBreathingLabel(a.actualBpm);
                return (
                  <View key={a.id} style={[styles.tableRow, idx % 2 === 0 && styles.tableRowEven]}>
                    <View style={{ flex: 2 }}>
                      <Text style={styles.tdText}>{a.memberName}</Text>
                      <Text style={styles.tdSubtext}>{a.exerciseLabel}</Text>
                    </View>
                    <Text style={[styles.tdText, { flex: 1 }]}>{a.predictedBpm}</Text>
                    <Text style={[styles.tdText, { flex: 1, fontWeight: 'bold', color: label.color }]}>
                      {a.actualBpm}
                    </Text>
                    <Text style={[styles.tdText, { flex: 1, color: label.color, fontSize: 11 }]}>
                      {label.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {!submitted
            ? <TouchableOpacity style={[styles.button, styles.buttonSubmit]} onPress={handleSubmit} disabled={isSaving}>
                {isSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>✅ Submit to Cloud</Text>}
              </TouchableOpacity>
            : <View style={styles.successBox}><Text style={styles.successText}>✅ Submitted!</Text></View>
          }
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { color: '#e74c3c', fontSize: 16 },

  header: { backgroundColor: '#0747a6', padding: 16 },
  headerSub: { fontSize: 12, color: '#b3d4ff', marginTop: 4 },
  title: { fontSize: 15, fontWeight: 'bold', color: '#fff' },

  memberScroll: { backgroundColor: '#fff', maxHeight: 48, borderBottomWidth: 1, borderBottomColor: '#dfe1e6' },
  memberScrollContent: { paddingHorizontal: 12, gap: 8, alignItems: 'center', paddingVertical: 8 },
  memberBtn: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: '#dfe1e6', backgroundColor: '#fafbfc' },
  memberBtnActive: { backgroundColor: '#0747a6', borderColor: '#0747a6' },
  memberBtnText: { fontSize: 13, color: '#42526e', fontWeight: '600' },
  memberBtnTextActive: { color: '#fff' },

  tabBar: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#dfe1e6' },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive: { borderBottomWidth: 3, borderBottomColor: '#0747a6' },
  tabText: { fontSize: 13, color: '#6b778c', fontWeight: '600' },
  tabTextActive: { color: '#0747a6' },

  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#172b4d', marginBottom: 12, borderLeftWidth: 4, borderLeftColor: '#0747a6', paddingLeft: 8 },
  instructionText: { fontSize: 13, color: '#42526e', marginBottom: 6, lineHeight: 20 },

  circleContainer: { alignItems: 'center', paddingVertical: 16 },
  outerCircle: { width: 150, height: 150, borderRadius: 75, backgroundColor: '#deebff', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#0747a6' },
  innerCircle: { width: 110, height: 110, borderRadius: 55, backgroundColor: '#0747a6', alignItems: 'center', justifyContent: 'center' },
  circleValue: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  circleUnit: { fontSize: 12, color: '#b3d4ff' },
  circleHint: { fontSize: 13, color: '#6b778c', marginTop: 12, fontStyle: 'italic' },

  timerBox: { marginTop: 12 },
  timerText: { fontSize: 14, fontWeight: '700', color: '#0747a6', textAlign: 'center', marginBottom: 6 },
  timerBar: { height: 8, backgroundColor: '#dfe1e6', borderRadius: 4, overflow: 'hidden' },
  timerBarFill: { height: '100%', backgroundColor: '#0747a6', borderRadius: 4 },

  exerciseBtn: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#dfe1e6', marginBottom: 8, backgroundColor: '#fafbfc' },
  exerciseBtnActive: { backgroundColor: '#0747a6', borderColor: '#0747a6' },
  exerciseEmoji: { fontSize: 22, marginTop: 2 },
  exerciseLabel: { fontSize: 13, color: '#172b4d', fontWeight: '600' },
  exerciseLabelActive: { color: '#fff' },
  exerciseInstruction: { fontSize: 11, color: '#6b778c', marginTop: 2, lineHeight: 16 },

  bpmInputRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 16 },
  bpmBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#0747a6', alignItems: 'center', justifyContent: 'center' },
  bpmBtnText: { color: '#fff', fontSize: 24, fontWeight: 'bold', lineHeight: 28 },
  bpmDisplay: { alignItems: 'center', minWidth: 80 },
  bpmValue: { fontSize: 36, fontWeight: 'bold', color: '#172b4d' },
  bpmUnit: { fontSize: 11, color: '#6b778c' },

  button: { borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 4 },
  buttonStart: { backgroundColor: '#0747a6' },
  buttonStop: { backgroundColor: '#de350b' },
  buttonSubmit: { backgroundColor: '#6554c0', marginBottom: 8 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  referenceRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f4f5f7' },
  referenceState: { fontSize: 13, color: '#42526e' },
  referenceRange: { fontSize: 13, fontWeight: '700' },

  tableHeader: { flexDirection: 'row', backgroundColor: '#0747a6', borderRadius: 6, padding: 8, marginBottom: 4 },
  thCell: { fontSize: 11, color: '#fff', fontWeight: '700' },
  tableRow: { flexDirection: 'row', padding: 8, borderBottomWidth: 1, borderBottomColor: '#f4f5f7', alignItems: 'center' },
  tableRowEven: { backgroundColor: '#fafbfc' },
  tdText: { fontSize: 12, color: '#172b4d' },
  tdSubtext: { fontSize: 10, color: '#6b778c', marginTop: 2 },

  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 16, color: '#6b778c', fontWeight: '600' },
  emptySubtext: { fontSize: 13, color: '#aaa', marginTop: 4 },
  successBox: { backgroundColor: '#e3fcef', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 8 },
  successText: { color: '#006644', fontWeight: '700', fontSize: 15 },
});
