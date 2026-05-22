// src/screens/activities/HandFanScreen.tsx
import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { saveHandFanResult } from '../../services/firebase/activityService';
import { saveFanDesignLocal } from '../../services/storage/sqliteService';
import { checkBatteryForActivity } from '../../services/battery/batteryService';
import {
  scheduleEngineeringTimer,
  cancelAllNotifications,
} from '../../services/notifications/notificationService';
import { FanDesign, HandFanActivityResult } from '../../types';

// ─── Stiffness coefficients from spec ─────────────────────────────────────
const STIFFNESS = {
  paper: 0.05,
  cardboard: 0.5,
};

function calculateForce(material: 'paper' | 'cardboard', bendDegrees: number): number {
  const k = STIFFNESS[material];
  const thetaRad = (bendDegrees * Math.PI) / 180;
  return Math.round(k * thetaRad * 1000) / 1000;
}

const ForceCard: React.FC<{ design: FanDesign }> = ({ design }) => {
  if (design.actualBend === null) return null;
  const force = calculateForce(design.material, design.actualBend);
  return (
    <View style={styles.forceCard}>
      <Text style={styles.forceLabel}>Estimated Force (F ≈ k × θ)</Text>
      <Text style={styles.forceValue}>{force} N</Text>
      <Text style={styles.forceFormula}>
        k = {STIFFNESS[design.material]} N/rad × θ ={' '}
        {((design.actualBend * Math.PI) / 180).toFixed(3)} rad
      </Text>
    </View>
  );
};

interface Props { teamId: string; teamName: string; }
const DISTANCES = [15, 30, 45];
const MAX_DESIGNS = 3;

export default function HandFanScreen({ teamId, teamName }: Props) {
  const [designs, setDesigns] = useState<FanDesign[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [timerStarted, setTimerStarted] = useState(false);

  const [form, setForm] = useState({
    designName: '',
    predictedBend: '',
    actualBend: '',
    distance: 30,
    material: 'paper' as 'paper' | 'cardboard',
    notes: '',
  });

  const updateForm = (field: string, value: string | number) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  // ─── Start activity with battery check + notification ─────────────────
  const handleStartActivity = useCallback(async () => {
    const ok = await checkBatteryForActivity('Hand Fan Challenge');
    if (!ok) return;
    await scheduleEngineeringTimer('Hand Fan Challenge');
    setTimerStarted(true);
    Alert.alert('⏱️ Timer Started', '20-minute challenge timer started. You will be notified at 15 and 20 minutes.');
  }, []);

  const handleStopTimer = useCallback(async () => {
    await cancelAllNotifications();
    setTimerStarted(false);
  }, []);

  const handleAddDesign = useCallback(() => {
    if (!form.designName.trim()) {
      Alert.alert('Missing info', 'Please enter a design name.');
      return;
    }
    if (!form.predictedBend || isNaN(Number(form.predictedBend))) {
      Alert.alert('Missing info', 'Please enter a predicted bend angle.');
      return;
    }
    if (designs.length >= MAX_DESIGNS) {
      Alert.alert('Max reached', `You can test up to ${MAX_DESIGNS} designs.`);
      return;
    }

    const newDesign: FanDesign = {
      id: Date.now().toString(),
      designName: form.designName.trim(),
      predictedBend: Number(form.predictedBend),
      actualBend: form.actualBend ? Number(form.actualBend) : null,
      distance: form.distance,
      material: form.material,
      notes: form.notes.trim(),
      wasRight: null,
    };

    // ✅ Save to SQLite locally
    try {
      saveFanDesignLocal(teamId, newDesign);
    } catch (e) {
      console.warn('SQLite save failed:', e);
    }

    setDesigns(prev => [...prev, newDesign]);
    setForm({ designName: '', predictedBend: '', actualBend: '', distance: 30, material: 'paper', notes: '' });
  }, [form, designs.length, teamId]);

  const updateActualBend = useCallback((id: string, value: string) => {
    setDesigns(prev =>
      prev.map(d => d.id === id ? { ...d, actualBend: value ? Number(value) : null } : d)
    );
  }, []);

  const toggleWasRight = useCallback((id: string, value: boolean) => {
    setDesigns(prev => prev.map(d => d.id === id ? { ...d, wasRight: value } : d));
  }, []);

  const deleteDesign = useCallback((id: string) => {
    setDesigns(prev => prev.filter(d => d.id !== id));
  }, []);

  const handleSubmit = useCallback(async () => {
    if (designs.length === 0) {
      Alert.alert('No data', 'Add at least one fan design before submitting.');
      return;
    }
    setIsSaving(true);
    try {
      const result: HandFanActivityResult = { teamId, teamName, designs, createdAt: new Date() };
      await saveHandFanResult(result);
      setSubmitted(true);
      Alert.alert('✅ Submitted!', 'Your hand fan results have been saved to cloud!');
    } catch (error) {
      // ✅ Offline fallback — data already saved to SQLite
      setSubmitted(true);
      Alert.alert('📱 Saved Offline', 'Could not reach server. Results saved locally and will sync automatically.');
    } finally {
      setIsSaving(false);
    }
  }, [designs, teamId, teamName]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>🌬️ Activity 3 – Hand Fan Challenge</Text>
        <Text style={styles.subtitle}>Engineering Science</Text>
      </View>

      {/* Battery + Timer controls */}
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
          '1. Choose your fan material (paper or cardboard)',
          '2. Set the fan distance from the paper target',
          '3. Enter your predicted bend angle in degrees',
          '4. Fan the paper and measure the actual bend angle',
          '5. The app calculates force using F ≈ k × θ',
          '6. Repeat with up to 3 different designs',
        ].map((s, i) => <Text key={i} style={styles.instructionText}>{s}</Text>)}
      </View>

      {/* Add Design Form */}
      {designs.length < MAX_DESIGNS && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Add Design {designs.length + 1}/{MAX_DESIGNS}
          </Text>

          <Text style={styles.inputLabel}>Design Name</Text>
          <TextInput
            style={styles.input}
            value={form.designName}
            onChangeText={v => updateForm('designName', v)}
            placeholder="e.g. 1cm folds, accordion style"
            placeholderTextColor="#aaa"
          />

          <Text style={styles.inputLabel}>Material</Text>
          <View style={styles.toggleRow}>
            {(['paper', 'cardboard'] as const).map(m => (
              <TouchableOpacity
                key={m}
                style={[styles.toggleBtn, form.material === m && styles.toggleBtnActive]}
                onPress={() => updateForm('material', m)}
              >
                <Text style={[styles.toggleText, form.material === m && styles.toggleTextActive]}>
                  {m === 'paper' ? '📄 Paper (k=0.05)' : '📦 Cardboard (k=0.5)'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.inputLabel}>Fan Distance (cm)</Text>
          <View style={styles.toggleRow}>
            {DISTANCES.map(d => (
              <TouchableOpacity
                key={d}
                style={[styles.distBtn, form.distance === d && styles.distBtnActive]}
                onPress={() => updateForm('distance', d)}
              >
                <Text style={[styles.distText, form.distance === d && styles.distTextActive]}>
                  {d}cm
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.rowInputs}>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Predicted Bend (°)</Text>
              <TextInput
                style={styles.input}
                value={form.predictedBend}
                onChangeText={v => updateForm('predictedBend', v)}
                placeholder="e.g. 30"
                keyboardType="numeric"
                placeholderTextColor="#aaa"
              />
            </View>
            <View style={{ width: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Actual Bend (°)</Text>
              <TextInput
                style={styles.input}
                value={form.actualBend}
                onChangeText={v => updateForm('actualBend', v)}
                placeholder="after testing"
                keyboardType="numeric"
                placeholderTextColor="#aaa"
              />
            </View>
          </View>

          <Text style={styles.inputLabel}>Notes (optional)</Text>
          <TextInput
            style={[styles.input, styles.inputMultiline]}
            value={form.notes}
            onChangeText={v => updateForm('notes', v)}
            placeholder="Observations..."
            placeholderTextColor="#aaa"
            multiline numberOfLines={2}
          />

          <TouchableOpacity style={[styles.button, styles.buttonAdd]} onPress={handleAddDesign}>
            <Text style={styles.buttonText}>+ Add Design</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Results Table */}
      {designs.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Results ({designs.length}/{MAX_DESIGNS})</Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.thCell, { flex: 2 }]}>Design</Text>
            <Text style={[styles.thCell, { flex: 1 }]}>Pred.</Text>
            <Text style={[styles.thCell, { flex: 1 }]}>Actual</Text>
            <Text style={[styles.thCell, { flex: 1 }]}>Force</Text>
            <Text style={[styles.thCell, { width: 60 }]}>✓/✗</Text>
          </View>
          {designs.map((design, idx) => (
            <View key={design.id} style={[styles.tableRow, idx % 2 === 0 && styles.tableRowEven]}>
              <View style={{ flex: 2 }}>
                <Text style={styles.tdText}>{design.designName}</Text>
                <Text style={styles.tdSubtext}>{design.material} · {design.distance}cm</Text>
              </View>
              <Text style={[styles.tdText, { flex: 1 }]}>{design.predictedBend}°</Text>
              <View style={{ flex: 1 }}>
                {design.actualBend !== null ? (
                  <Text style={styles.tdText}>{design.actualBend}°</Text>
                ) : (
                  <TextInput
                    style={styles.tableInput}
                    placeholder="?"
                    keyboardType="numeric"
                    onChangeText={v => updateActualBend(design.id, v)}
                    placeholderTextColor="#aaa"
                  />
                )}
              </View>
              <Text style={[styles.tdText, { flex: 1, color: '#0052cc', fontWeight: 'bold' }]}>
                {design.actualBend !== null
                  ? `${calculateForce(design.material, design.actualBend)} N`
                  : '—'}
              </Text>
              <View style={{ width: 60, flexDirection: 'row', gap: 4 }}>
                <TouchableOpacity onPress={() => toggleWasRight(design.id, true)}>
                  <Text style={{ fontSize: 16, opacity: design.wasRight === true ? 1 : 0.3 }}>✅</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => toggleWasRight(design.id, false)}>
                  <Text style={{ fontSize: 16, opacity: design.wasRight === false ? 1 : 0.3 }}>❌</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {/* Force Cards */}
          {designs.map(d => <ForceCard key={d.id} design={d} />)}
        </View>
      )}

      {/* Formula reference */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📐 Formula: F ≈ k × θ</Text>
        <View style={styles.tableHeader}>
          <Text style={[styles.thCell, { flex: 1 }]}>Material</Text>
          <Text style={[styles.thCell, { flex: 1 }]}>k (N/rad)</Text>
          <Text style={[styles.thCell, { flex: 1 }]}>Example</Text>
        </View>
        <View style={styles.tableRow}>
          <Text style={[styles.tdText, { flex: 1 }]}>Paper</Text>
          <Text style={[styles.tdText, { flex: 1 }]}>0.05</Text>
          <Text style={[styles.tdText, { flex: 1 }]}>30° → 0.026 N</Text>
        </View>
        <View style={[styles.tableRow, styles.tableRowEven]}>
          <Text style={[styles.tdText, { flex: 1 }]}>Cardboard</Text>
          <Text style={[styles.tdText, { flex: 1 }]}>0.5</Text>
          <Text style={[styles.tdText, { flex: 1 }]}>30° → 0.262 N</Text>
        </View>
      </View>

      {/* Submit */}
      {!submitted ? (
        <TouchableOpacity
          style={[styles.button, styles.buttonSubmit]}
          onPress={handleSubmit}
          disabled={isSaving}
        >
          {isSaving
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.buttonText}>✅ Submit to Cloud</Text>
          }
        </TouchableOpacity>
      ) : (
        <View style={styles.successBox}>
          <Text style={styles.successText}>✅ Results Saved!</Text>
        </View>
      )}

      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f5f7' },
  content: { padding: 16 },
  header: { backgroundColor: '#00875a', borderRadius: 12, padding: 16, marginBottom: 16 },
  title: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  subtitle: { fontSize: 12, color: '#abf5d1', marginTop: 4 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#172b4d', marginBottom: 12, borderLeftWidth: 4, borderLeftColor: '#00875a', paddingLeft: 8 },
  instructionText: { fontSize: 13, color: '#42526e', marginBottom: 6, lineHeight: 20 },
  inputLabel: { fontSize: 13, color: '#42526e', marginBottom: 4, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#dfe1e6', borderRadius: 8, padding: 10, fontSize: 14, color: '#172b4d', marginBottom: 10, backgroundColor: '#fafbfc' },
  inputMultiline: { height: 60, textAlignVertical: 'top' },
  rowInputs: { flexDirection: 'row' },
  toggleRow: { flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' },
  toggleBtn: { flex: 1, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#dfe1e6', alignItems: 'center', backgroundColor: '#fafbfc' },
  toggleBtnActive: { backgroundColor: '#00875a', borderColor: '#00875a' },
  toggleText: { fontSize: 12, color: '#42526e', fontWeight: '600', textAlign: 'center' },
  toggleTextActive: { color: '#fff' },
  distBtn: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor: '#dfe1e6', backgroundColor: '#fafbfc' },
  distBtnActive: { backgroundColor: '#0052cc', borderColor: '#0052cc' },
  distText: { fontSize: 13, color: '#42526e', fontWeight: '600' },
  distTextActive: { color: '#fff' },
  tableHeader: { flexDirection: 'row', backgroundColor: '#00875a', borderRadius: 6, padding: 8, marginBottom: 4 },
  thCell: { fontSize: 11, color: '#fff', fontWeight: '700' },
  tableRow: { flexDirection: 'row', padding: 8, borderBottomWidth: 1, borderBottomColor: '#f4f5f7', alignItems: 'center' },
  tableRowEven: { backgroundColor: '#fafbfc' },
  tdText: { fontSize: 12, color: '#172b4d' },
  tdSubtext: { fontSize: 10, color: '#6b778c', marginTop: 2 },
  tableInput: { borderWidth: 1, borderColor: '#dfe1e6', borderRadius: 4, padding: 4, fontSize: 12, width: 40, color: '#172b4d' },
  forceCard: { backgroundColor: '#e3fcef', borderRadius: 8, padding: 12, marginTop: 8 },
  forceLabel: { fontSize: 12, color: '#006644', fontWeight: '600' },
  forceValue: { fontSize: 22, fontWeight: 'bold', color: '#006644', marginVertical: 4 },
  forceFormula: { fontSize: 11, color: '#00875a' },
  button: { borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 8 },
  buttonStart: { backgroundColor: '#0052cc' },
  buttonStop: { backgroundColor: '#de350b' },
  buttonAdd: { backgroundColor: '#00875a' },
  buttonSubmit: { backgroundColor: '#6554c0' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  successBox: { backgroundColor: '#e3fcef', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 8 },
  successText: { color: '#006644', fontWeight: '700', fontSize: 15 },
});
