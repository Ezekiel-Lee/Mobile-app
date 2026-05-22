// src/screens/activities/ParachuteScreen.tsx
import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { CameraView, CameraType, useCameraPermissions } from 'expo-camera';
import { saveParachuteResult } from '../../services/firebase/activityService';
import { saveParachuteAttemptLocal } from '../../services/storage/sqliteService';
import { ParachuteAttempt, ParachuteActivityResult } from '../../types';

// ─── Physics calculations ──────────────────────────────────────────────────
function calcFinalVelocity(distance: number, time: number): number {
  if (time === 0) return 0;
  return Math.round((distance / time) * 1000) / 1000;
}

function calcAcceleration(finalVelocity: number, time: number): number {
  if (time === 0) return 0;
  return Math.round((finalVelocity / time) * 1000) / 1000;
}

function calcNetForce(mass: number, acceleration: number): number {
  return Math.round(mass * acceleration * 1000) / 1000;
}

function calcWeight(mass: number): number {
  return Math.round(mass * 9.8 * 1000) / 1000;
}

function calcDragForce(weight: number, netForce: number): number {
  return Math.round((weight - netForce) * 1000) / 1000;
}

function calcGForce(impactVelocity: number, contactTime: number): number {
  if (contactTime === 0) return 0;
  return Math.round((impactVelocity / contactTime / 9.8) * 100) / 100;
}

function getGForceRisk(gForce: number): { label: string; color: string } {
  if (gForce < 5)  return { label: 'No injury',           color: '#27ae60' };
  if (gForce < 10) return { label: 'Possible bruising',   color: '#f1c40f' };
  if (gForce < 30) return { label: 'Serious injury risk', color: '#e67e22' };
  if (gForce < 50) return { label: 'Severe injury risk',  color: '#e74c3c' };
  return                  { label: '🚨 Life-threatening',  color: '#c0392b' };
}

// ─── Timer component ───────────────────────────────────────────────────────
const TimerDisplay: React.FC<{ ms: number; running: boolean }> = ({ ms, running }) => (
  <View style={styles.timerDisplay}>
    <Text style={[styles.timerText, running && styles.timerTextRunning]}>
      {(ms / 1000).toFixed(3)}s
    </Text>
    {running && <Text style={styles.timerRecording}>● RECORDING</Text>}
  </View>
);

// ─── Physics result card ───────────────────────────────────────────────────
const PhysicsCard: React.FC<{ attempt: ParachuteAttempt }> = ({ attempt }) => {
  const risk = getGForceRisk(attempt.gForce ?? 0);
  return (
    <View style={styles.physicsCard}>
      <Text style={styles.physicsTitle}>📐 Physics Results — {attempt.designName}</Text>
      <View style={styles.physicsGrid}>
        {[
          { label: 'Final Velocity', value: `${attempt.finalVelocity} m/s`, color: '#0052cc' },
          { label: 'Acceleration', value: `${attempt.acceleration} m/s²`, color: '#403294' },
          { label: 'Net Force', value: `${attempt.netForce} N`, color: '#006644' },
          { label: 'Weight', value: `${attempt.weight} N`, color: '#42526e' },
          { label: 'Drag Force', value: `${attempt.dragForce} N`, color: '#00875a' },
          { label: 'G-Force', value: `${attempt.gForce} g`, color: risk.color },
        ].map(item => (
          <View key={item.label} style={styles.physicsItem}>
            <Text style={styles.physicsLabel}>{item.label}</Text>
            <Text style={[styles.physicsValue, { color: item.color }]}>{item.value}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.riskBadge, { backgroundColor: risk.color + '20' }]}>
        <Text style={[styles.riskText, { color: risk.color }]}>
          G-Force Risk: {risk.label}
        </Text>
      </View>
    </View>
  );
};

// ─── Main Screen ───────────────────────────────────────────────────────────
interface Props { teamId: string; teamName: string; }
const MAX_ATTEMPTS = 3;
const GRAVITY = 9.8;

export default function ParachuteScreen({ teamId, teamName }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const [attempts, setAttempts] = useState<ParachuteAttempt[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [activeTab, setActiveTab] = useState<'setup' | 'record' | 'results'>('setup');
  const [isRecording, setIsRecording] = useState(false);
  const [showCamera, setShowCamera] = useState(false);

  // Timer state
  const [timerMs, setTimerMs] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);

  // Form state
  const [form, setForm] = useState({
    designName: 'No parachute (baseline)',
    dropHeight: '',
    toyMass: '',
    predictedTime: '',
    actualFallTime: '',
    contactTime: '',
    bounces: false,
    reboundVelocity: '',
    notes: '',
  });

  const updateForm = (field: string, value: string | boolean) =>
    setForm(prev => ({ ...prev, [field]: value }));

  // ─── Timer controls ──────────────────────────────────────────────────────
  const startTimer = () => {
    startTimeRef.current = Date.now();
    setTimerMs(0);
    setTimerRunning(true);
    timerRef.current = setInterval(() => {
      setTimerMs(Date.now() - startTimeRef.current);
    }, 10);
  };

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setTimerRunning(false);
    const elapsed = Date.now() - startTimeRef.current;
    setTimerMs(elapsed);
    updateForm('actualFallTime', (elapsed / 1000).toFixed(3));
  };

  const resetTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setTimerRunning(false);
    setTimerMs(0);
  };

  // ─── Camera recording ────────────────────────────────────────────────────
  const startRecording = async () => {
    if (!cameraRef.current) return;
    setIsRecording(true);
    startTimer();
    try {
      await cameraRef.current.recordAsync({ maxDuration: 30 });
    } catch (e) {
      console.warn('Recording error:', e);
    }
  };

  const stopRecording = async () => {
    if (!cameraRef.current) return;
    stopTimer();
    cameraRef.current.stopRecording();
    setIsRecording(false);
  };

  // ─── Calculate & save attempt ────────────────────────────────────────────
  const handleCalculate = useCallback(() => {
    if (!form.dropHeight || !form.toyMass || !form.actualFallTime) {
      Alert.alert('Missing info', 'Please enter drop height, toy mass, and fall time.');
      return;
    }
    if (attempts.length >= MAX_ATTEMPTS) {
      Alert.alert('Max reached', `Maximum ${MAX_ATTEMPTS} prototype attempts.`);
      return;
    }

    const h = Number(form.dropHeight);
    const m = Number(form.toyMass) / 1000; // convert g to kg
    const t = Number(form.actualFallTime);
    const ct = Number(form.contactTime) || 0.05;
    const rv = Number(form.reboundVelocity) || 0;

    const finalVelocity = calcFinalVelocity(h, t);
    const acceleration = calcAcceleration(finalVelocity, t);
    const netForce = calcNetForce(m, acceleration);
    const weight = calcWeight(m);
    const dragForce = calcDragForce(weight, netForce);

    // G-force calculation
    const deltaV = form.bounces ? finalVelocity + rv : finalVelocity;
    const gForce = calcGForce(deltaV, ct);

    const attempt: ParachuteAttempt = {
      id: Date.now().toString(),
      designName: form.designName || `Prototype ${attempts.length + 1}`,
      dropHeight: h,
      toyMassG: Number(form.toyMass),
      predictedTime: Number(form.predictedTime) || 0,
      actualFallTime: t,
      contactTime: ct,
      bounces: form.bounces,
      finalVelocity,
      acceleration,
      netForce,
      weight,
      dragForce,
      gForce,
      notes: form.notes,
      timestamp: new Date(),
    };

    try { saveParachuteAttemptLocal(teamId, attempt); } catch (e) {}
    setAttempts(prev => [...prev, attempt]);
    setForm({
      designName: `Prototype ${attempts.length + 2}`,
      dropHeight: form.dropHeight,
      toyMass: form.toyMass,
      predictedTime: '',
      actualFallTime: '',
      contactTime: '',
      bounces: false,
      reboundVelocity: '',
      notes: '',
    });
    resetTimer();
    setActiveTab('results');
    Alert.alert('✅ Calculated!', `Final velocity: ${finalVelocity} m/s\nG-Force: ${gForce} g`);
  }, [form, attempts, teamId]);

  const handleSubmit = useCallback(async () => {
    if (attempts.length === 0) {
      Alert.alert('No data', 'Complete at least one drop before submitting.');
      return;
    }
    setIsSaving(true);
    try {
      const result: ParachuteActivityResult = { teamId, teamName, attempts, createdAt: new Date() };
      await saveParachuteResult(result);
      setSubmitted(true);
      Alert.alert('✅ Submitted!', 'Results saved to cloud!');
    } catch {
      Alert.alert('Offline', 'Saved locally. Will sync when online.');
      setSubmitted(true);
    } finally {
      setIsSaving(false);
    }
  }, [attempts, teamId, teamName]);

  // ─── Permission check ─────────────────────────────────────────────────────
  if (!permission) return <View style={styles.centered}><ActivityIndicator /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: '#f4f5f7' }}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>🪂 Activity 1 – Parachute Drop Challenge</Text>
        <Text style={styles.headerSub}>Engineering + Physics  |  {attempts.length}/{MAX_ATTEMPTS} prototypes</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        {(['setup', 'record', 'results'] as const).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'setup' ? '⚙️ Setup'
                : tab === 'record' ? '🎬 Record'
                : `📊 Results (${attempts.length})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Tab: Setup ── */}
      {activeTab === 'setup' && (
        <ScrollView contentContainerStyle={styles.content}>

          {/* Instructions */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📋 Instructions</Text>
            {[
              '1. Measure the drop height (table or elevated surface).',
              '2. Weigh the toy in grams.',
              '3. Drop the toy WITHOUT a parachute first (baseline test).',
              '4. Build your parachute and repeat up to 3 times.',
              '5. Use the Record tab to time the fall and record video.',
              '6. Enter the data here to calculate physics results.',
            ].map((s, i) => <Text key={i} style={styles.instructionText}>{s}</Text>)}
          </View>

          {/* Design info */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Design Details</Text>

            <Text style={styles.inputLabel}>Design Name</Text>
            <TextInput
              style={styles.input}
              value={form.designName}
              onChangeText={v => updateForm('designName', v)}
              placeholder="e.g. No parachute (baseline)"
              placeholderTextColor="#aaa"
            />

            <View style={styles.rowInputs}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Drop Height (m)</Text>
                <TextInput
                  style={styles.input}
                  value={form.dropHeight}
                  onChangeText={v => updateForm('dropHeight', v)}
                  placeholder="e.g. 1.2"
                  keyboardType="numeric"
                  placeholderTextColor="#aaa"
                />
              </View>
              <View style={{ width: 12 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Toy Mass (g)</Text>
                <TextInput
                  style={styles.input}
                  value={form.toyMass}
                  onChangeText={v => updateForm('toyMass', v)}
                  placeholder="e.g. 50"
                  keyboardType="numeric"
                  placeholderTextColor="#aaa"
                />
              </View>
            </View>

            <Text style={styles.inputLabel}>Predicted Fall Time (s)</Text>
            <TextInput
              style={styles.input}
              value={form.predictedTime}
              onChangeText={v => updateForm('predictedTime', v)}
              placeholder="e.g. 0.5"
              keyboardType="numeric"
              placeholderTextColor="#aaa"
            />

            <Text style={styles.inputLabel}>Actual Fall Time (s) — from timer or video</Text>
            <TextInput
              style={styles.input}
              value={form.actualFallTime}
              onChangeText={v => updateForm('actualFallTime', v)}
              placeholder="e.g. 0.48"
              keyboardType="numeric"
              placeholderTextColor="#aaa"
            />

            <Text style={styles.inputLabel}>Contact Time (s) — from slow-motion video</Text>
            <TextInput
              style={styles.input}
              value={form.contactTime}
              onChangeText={v => updateForm('contactTime', v)}
              placeholder="e.g. 0.05"
              keyboardType="numeric"
              placeholderTextColor="#aaa"
            />

            {/* Bounces toggle */}
            <Text style={styles.inputLabel}>Did the toy bounce?</Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.toggleBtn, !form.bounces && styles.toggleBtnActive]}
                onPress={() => updateForm('bounces', false)}
              >
                <Text style={[styles.toggleText, !form.bounces && styles.toggleTextActive]}>No bounce</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, form.bounces && styles.toggleBtnActive]}
                onPress={() => updateForm('bounces', true)}
              >
                <Text style={[styles.toggleText, form.bounces && styles.toggleTextActive]}>Bounced</Text>
              </TouchableOpacity>
            </View>

            {form.bounces && (
              <>
                <Text style={styles.inputLabel}>Rebound Velocity (m/s) — from slow-motion</Text>
                <TextInput
                  style={styles.input}
                  value={form.reboundVelocity}
                  onChangeText={v => updateForm('reboundVelocity', v)}
                  placeholder="e.g. 1.47"
                  keyboardType="numeric"
                  placeholderTextColor="#aaa"
                />
              </>
            )}

            <Text style={styles.inputLabel}>Notes / Observations</Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={form.notes}
              onChangeText={v => updateForm('notes', v)}
              placeholder="What did you observe?"
              placeholderTextColor="#aaa"
              multiline
              numberOfLines={3}
            />

            <TouchableOpacity
              style={[styles.button, styles.buttonCalc]}
              onPress={handleCalculate}
            >
              <Text style={styles.buttonText}>📐 Calculate Physics</Text>
            </TouchableOpacity>
          </View>

          {/* Formula reference */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📐 Formula Reference</Text>
            {[
              { label: 'Final Velocity', formula: 'v = distance ÷ time' },
              { label: 'Acceleration', formula: 'a = v ÷ time' },
              { label: 'Net Force', formula: 'F = mass × acceleration' },
              { label: 'Weight', formula: 'W = mass × 9.8' },
              { label: 'Drag Force', formula: 'Drag = Weight − Net Force' },
              { label: 'G-Force (no bounce)', formula: 'g = impact speed ÷ contact time ÷ 9.8' },
              { label: 'G-Force (bounce)', formula: 'g = (impact + rebound) ÷ contact time ÷ 9.8' },
            ].map(row => (
              <View key={row.label} style={styles.formulaRow}>
                <Text style={styles.formulaLabel}>{row.label}</Text>
                <Text style={styles.formulaValue}>{row.formula}</Text>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      {/* ── Tab: Record ── */}
      {activeTab === 'record' && (
        <ScrollView contentContainerStyle={styles.content}>
          {/* Timer */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>⏱️ Drop Timer</Text>
            <TimerDisplay ms={timerMs} running={timerRunning} />
            <View style={styles.timerBtnRow}>
              <TouchableOpacity
                style={[styles.button, timerRunning ? styles.buttonStop : styles.buttonStart, { flex: 1 }]}
                onPress={timerRunning ? stopTimer : startTimer}
              >
                <Text style={styles.buttonText}>
                  {timerRunning ? '⏹ Stop (toy hits ground)' : '▶️ Start (drop toy)'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.resetBtn} onPress={resetTimer}>
                <Text style={styles.resetBtnText}>↺</Text>
              </TouchableOpacity>
            </View>
            {timerMs > 0 && !timerRunning && (
              <View style={styles.capturedTime}>
                <Text style={styles.capturedTimeText}>
                  ✅ Captured: {(timerMs / 1000).toFixed(3)}s → copied to Setup tab
                </Text>
              </View>
            )}
          </View>

          {/* Camera */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>🎬 Video Recording</Text>
            {!permission.granted ? (
              <TouchableOpacity style={[styles.button, styles.buttonStart]} onPress={requestPermission}>
                <Text style={styles.buttonText}>📷 Grant Camera Permission</Text>
              </TouchableOpacity>
            ) : !showCamera ? (
              <TouchableOpacity
                style={[styles.button, styles.buttonStart]}
                onPress={() => setShowCamera(true)}
              >
                <Text style={styles.buttonText}>📷 Open Camera</Text>
              </TouchableOpacity>
            ) : (
              <>
                <CameraView
                  ref={cameraRef}
                  style={styles.camera}
                  mode="video"
                  facing="back"
                />
                <View style={styles.cameraBtnRow}>
                  <TouchableOpacity
                    style={[styles.button, isRecording ? styles.buttonStop : styles.buttonRec, { flex: 1 }]}
                    onPress={isRecording ? stopRecording : startRecording}
                  >
                    <Text style={styles.buttonText}>
                      {isRecording ? '⏹ Stop Recording' : '🔴 Record Drop'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.closeBtn}
                    onPress={() => { setShowCamera(false); setIsRecording(false); }}
                  >
                    <Text style={styles.closeBtnText}>✕</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.cameraHint}>
                  💡 Use slow-motion for contact time measurement
                </Text>
              </>
            )}
          </View>

          {/* Tips */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>💡 Recording Tips</Text>
            {[
              'Place a ruler in frame for scale reference',
              'Film from the side to see the full drop',
              'Use slow-motion to identify first contact moment',
              'Record from drop release to complete stop',
            ].map((tip, i) => <Text key={i} style={styles.instructionText}>• {tip}</Text>)}
          </View>
        </ScrollView>
      )}

      {/* ── Tab: Results ── */}
      {activeTab === 'results' && (
        <ScrollView contentContainerStyle={styles.content}>
          {attempts.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No attempts yet.</Text>
              <Text style={styles.emptySubtext}>Go to Setup tab to enter measurements.</Text>
            </View>
          ) : (
            <>
              {/* Results table */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Results Table ({attempts.length}/{MAX_ATTEMPTS})</Text>
                <View style={styles.tableHeader}>
                  <Text style={[styles.thCell, { flex: 2 }]}>Design</Text>
                  <Text style={[styles.thCell, { flex: 1 }]}>Predicted</Text>
                  <Text style={[styles.thCell, { flex: 1 }]}>Actual</Text>
                  <Text style={[styles.thCell, { flex: 1 }]}>Velocity</Text>
                </View>
                {attempts.map((a, idx) => (
                  <View key={a.id} style={[styles.tableRow, idx % 2 === 0 && styles.tableRowEven]}>
                    <View style={{ flex: 2 }}>
                      <Text style={styles.tdText}>{a.designName}</Text>
                      <Text style={styles.tdSubtext}>{a.dropHeight}m · {a.toyMassG}g</Text>
                    </View>
                    <Text style={[styles.tdText, { flex: 1 }]}>
                      {a.predictedTime > 0 ? `${a.predictedTime}s` : '—'}
                    </Text>
                    <Text style={[styles.tdText, { flex: 1 }]}>{a.actualFallTime}s</Text>
                    <Text style={[styles.tdText, { flex: 1, color: '#0052cc', fontWeight: 'bold' }]}>
                      {a.finalVelocity} m/s
                    </Text>
                  </View>
                ))}
              </View>

              {/* Physics cards */}
              {attempts.map(a => <PhysicsCard key={a.id} attempt={a} />)}

              {/* G-Force reference */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>📊 G-Force Reference</Text>
                {[
                  { range: '1–5 g',  example: 'Elevators, amusement rides',     risk: 'No injury',           color: '#27ae60' },
                  { range: '5–10 g', example: 'Hard falls while running',        risk: 'Possible bruising',   color: '#f1c40f' },
                  { range: '10–30 g', example: 'Sports collisions, car crashes', risk: 'Serious injury risk', color: '#e67e22' },
                  { range: '30–50 g', example: 'Severe car crashes',             risk: 'High injury risk',    color: '#e74c3c' },
                  { range: '50+ g',  example: 'No cushioning stops',             risk: '🚨 Life-threatening', color: '#c0392b' },
                ].map(row => (
                  <View key={row.range} style={styles.referenceRow}>
                    <Text style={styles.referenceRange}>{row.range}</Text>
                    <Text style={styles.referenceExample}>{row.example}</Text>
                    <Text style={[styles.referenceRisk, { color: row.color }]}>{row.risk}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {!submitted
            ? <TouchableOpacity
                style={[styles.button, styles.buttonSubmit]}
                onPress={handleSubmit}
                disabled={isSaving}
              >
                {isSaving
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={styles.buttonText}>✅ Submit to Cloud</Text>
                }
              </TouchableOpacity>
            : <View style={styles.successBox}>
                <Text style={styles.successText}>✅ Submitted!</Text>
              </View>
          }
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  header: { backgroundColor: '#bf2600', padding: 16 },
  headerSub: { fontSize: 12, color: '#ffbdad', marginTop: 4 },
  title: { fontSize: 15, fontWeight: 'bold', color: '#fff' },

  tabBar: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#dfe1e6' },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive: { borderBottomWidth: 3, borderBottomColor: '#bf2600' },
  tabText: { fontSize: 12, color: '#6b778c', fontWeight: '600' },
  tabTextActive: { color: '#bf2600' },

  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#172b4d', marginBottom: 12, borderLeftWidth: 4, borderLeftColor: '#bf2600', paddingLeft: 8 },
  instructionText: { fontSize: 13, color: '#42526e', marginBottom: 6, lineHeight: 20 },

  inputLabel: { fontSize: 13, color: '#42526e', marginBottom: 4, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#dfe1e6', borderRadius: 8, padding: 10, fontSize: 14, color: '#172b4d', marginBottom: 10, backgroundColor: '#fafbfc' },
  inputMultiline: { height: 70, textAlignVertical: 'top' },
  rowInputs: { flexDirection: 'row' },

  toggleRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  toggleBtn: { flex: 1, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#dfe1e6', alignItems: 'center', backgroundColor: '#fafbfc' },
  toggleBtnActive: { backgroundColor: '#bf2600', borderColor: '#bf2600' },
  toggleText: { fontSize: 13, color: '#42526e', fontWeight: '600' },
  toggleTextActive: { color: '#fff' },

  timerDisplay: { alignItems: 'center', paddingVertical: 16 },
  timerText: { fontSize: 52, fontWeight: 'bold', color: '#172b4d', fontVariant: ['tabular-nums'] },
  timerTextRunning: { color: '#bf2600' },
  timerRecording: { fontSize: 13, color: '#bf2600', fontWeight: '700', marginTop: 4 },

  timerBtnRow: { flexDirection: 'row', gap: 8 },
  capturedTime: { backgroundColor: '#e3fcef', borderRadius: 8, padding: 10, marginTop: 8, alignItems: 'center' },
  capturedTimeText: { color: '#006644', fontWeight: '600', fontSize: 13 },

  camera: { width: '100%', height: 240, borderRadius: 8, overflow: 'hidden', marginBottom: 8 },
  cameraBtnRow: { flexDirection: 'row', gap: 8 },
  cameraHint: { fontSize: 12, color: '#6b778c', marginTop: 6, fontStyle: 'italic' },
  closeBtn: { width: 46, height: 46, borderRadius: 8, backgroundColor: '#dfe1e6', alignItems: 'center', justifyContent: 'center' },
  closeBtnText: { fontSize: 16, color: '#42526e', fontWeight: '700' },

  button: { borderRadius: 8, padding: 13, alignItems: 'center', marginTop: 4 },
  buttonStart: { backgroundColor: '#bf2600' },
  buttonStop: { backgroundColor: '#de350b' },
  buttonRec: { backgroundColor: '#de350b' },
  buttonCalc: { backgroundColor: '#0052cc' },
  buttonSubmit: { backgroundColor: '#6554c0', marginBottom: 8 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  resetBtn: { width: 46, height: 46, borderRadius: 8, backgroundColor: '#dfe1e6', alignItems: 'center', justifyContent: 'center' },
  resetBtnText: { fontSize: 18, color: '#42526e', fontWeight: '700' },

  physicsCard: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, borderLeftWidth: 4, borderLeftColor: '#0052cc', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 },
  physicsTitle: { fontSize: 13, fontWeight: '700', color: '#172b4d', marginBottom: 10 },
  physicsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  physicsItem: { width: '30%', backgroundColor: '#f4f5f7', borderRadius: 8, padding: 8, alignItems: 'center' },
  physicsLabel: { fontSize: 10, color: '#6b778c', marginBottom: 4, textAlign: 'center' },
  physicsValue: { fontSize: 14, fontWeight: 'bold' },
  riskBadge: { borderRadius: 8, padding: 8, alignItems: 'center' },
  riskText: { fontSize: 13, fontWeight: '700' },

  formulaRow: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f4f5f7' },
  formulaLabel: { width: 120, fontSize: 12, fontWeight: '700', color: '#172b4d' },
  formulaValue: { flex: 1, fontSize: 12, color: '#0052cc' },

  tableHeader: { flexDirection: 'row', backgroundColor: '#bf2600', borderRadius: 6, padding: 8, marginBottom: 4 },
  thCell: { fontSize: 11, color: '#fff', fontWeight: '700' },
  tableRow: { flexDirection: 'row', padding: 8, borderBottomWidth: 1, borderBottomColor: '#f4f5f7', alignItems: 'center' },
  tableRowEven: { backgroundColor: '#fafbfc' },
  tdText: { fontSize: 12, color: '#172b4d' },
  tdSubtext: { fontSize: 10, color: '#6b778c', marginTop: 2 },

  referenceRow: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f4f5f7', alignItems: 'center' },
  referenceRange: { width: 70, fontSize: 12, fontWeight: '700', color: '#172b4d' },
  referenceExample: { flex: 1, fontSize: 11, color: '#42526e' },
  referenceRisk: { fontSize: 11, fontWeight: '600', textAlign: 'right' },

  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 16, color: '#6b778c', fontWeight: '600' },
  emptySubtext: { fontSize: 13, color: '#aaa', marginTop: 4 },
  successBox: { backgroundColor: '#e3fcef', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 8 },
  successText: { color: '#006644', fontWeight: '700', fontSize: 15 },
});
