// src/screens/activities/ReactionScreen.tsx
import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Alert, ActivityIndicator, Animated,
} from 'react-native';
import { saveReactionResult } from '../../services/firebase/activityService';
import { saveReactionAttemptLocal } from '../../services/storage/sqliteService';
import { ReactionAttempt, ReactionActivityResult } from '../../types';

// ─── Helpers ───────────────────────────────────────────────────────────────
function getReactionLabel(ms: number): { label: string; color: string } {
  if (ms < 150) return { label: 'Superhuman ⚡', color: '#403294' };
  if (ms < 200) return { label: 'Excellent 🟢',  color: '#27ae60' };
  if (ms < 250) return { label: 'Good 🟡',        color: '#f1c40f' };
  if (ms < 350) return { label: 'Average 🟠',     color: '#e67e22' };
  return               { label: 'Keep trying 🔴', color: '#e74c3c' };
}

// ─── Phase 1 & 2: Tap Reaction ─────────────────────────────────────────────
const TapReactionGame: React.FC<{
  hand: 'dominant' | 'non-dominant';
  memberName: string;
  onResult: (ms: number) => void;
}> = ({ hand, memberName, onResult }) => {
  const [phase, setPhase] = useState<'waiting' | 'ready' | 'tap' | 'result'>('waiting');
  const [reactionTime, setReactionTime] = useState<number | null>(null);
  const [tooEarly, setTooEarly] = useState(false);
  const showTimeRef = useRef<number>(0);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;

  const startGame = () => {
    setPhase('ready');
    setTooEarly(false);
    setReactionTime(null);

    // Random delay 1-4 seconds
    const delay = 1000 + Math.random() * 3000;
    timeoutRef.current = setTimeout(() => {
      showTimeRef.current = Date.now();
      setPhase('tap');
      Animated.timing(opacity, { toValue: 1, duration: 100, useNativeDriver: true }).start();
    }, delay);
  };

  const handleTap = () => {
    if (phase === 'ready') {
      // Too early!
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setTooEarly(true);
      setPhase('waiting');
      return;
    }
    if (phase === 'tap') {
      const ms = Date.now() - showTimeRef.current;
      setReactionTime(ms);
      setPhase('result');
      Animated.timing(opacity, { toValue: 0, duration: 100, useNativeDriver: true }).start();
      onResult(ms);
    }
  };

  return (
    <View style={styles.gameBox}>
      <Text style={styles.gameHandLabel}>
        {hand === 'dominant' ? '✋ Dominant Hand' : '🤚 Non-Dominant Hand'} — {memberName}
      </Text>

      {phase === 'waiting' && (
        <>
          {tooEarly && (
            <Text style={styles.tooEarlyText}>⚠️ Too early! Wait for the button.</Text>
          )}
          <TouchableOpacity style={styles.startBtn} onPress={startGame}>
            <Text style={styles.startBtnText}>▶️ Start</Text>
          </TouchableOpacity>
        </>
      )}

      {phase === 'ready' && (
        <TouchableOpacity style={styles.waitBox} onPress={handleTap} activeOpacity={1}>
          <Text style={styles.waitText}>Wait for it...</Text>
          <Text style={styles.waitSubtext}>Don't tap yet!</Text>
        </TouchableOpacity>
      )}

      {phase === 'tap' && (
        <Animated.View style={{ opacity }}>
          <TouchableOpacity style={styles.tapBox} onPress={handleTap} activeOpacity={0.8}>
            <Text style={styles.tapText}>TAP!</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      {phase === 'result' && reactionTime !== null && (
        <View style={styles.resultBox}>
          <Text style={styles.resultTime}>{reactionTime} ms</Text>
          <Text style={[styles.resultLabel, { color: getReactionLabel(reactionTime).color }]}>
            {getReactionLabel(reactionTime).label}
          </Text>
          <TouchableOpacity style={styles.startBtn} onPress={startGame}>
            <Text style={styles.startBtnText}>↺ Try Again</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

// ─── Phase 3: Tracing Challenge ────────────────────────────────────────────
const TracingChallenge: React.FC<{
  memberName: string;
  onResult: (accuracy: number, delay: number) => void;
}> = ({ memberName, onResult }) => {
  const [isActive, setIsActive] = useState(false);
  const [targetX, setTargetX] = useState(50);
  const [targetY, setTargetY] = useState(50);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [done, setDone] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);

  const startTracing = () => {
    setHits(0);
    setMisses(0);
    setTimeLeft(15);
    setDone(false);
    setIsActive(true);
    startTimeRef.current = Date.now();

    // Move target every 1.2 seconds
    intervalRef.current = setInterval(() => {
      setTargetX(Math.random() * 80 + 5);
      setTargetY(Math.random() * 60 + 5);
      setMisses(prev => prev + 1); // Count as miss if not tapped in time
    }, 1200);

    // Countdown
    let count = 15;
    timerRef.current = setInterval(() => {
      count--;
      setTimeLeft(count);
      if (count <= 0) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        if (timerRef.current) clearInterval(timerRef.current);
        setIsActive(false);
        setDone(true);
      }
    }, 1000);
  };

  const handleTargetTap = () => {
    if (!isActive) return;
    setHits(prev => prev + 1);
    setMisses(prev => Math.max(0, prev - 1)); // Remove pending miss
    // Move immediately on hit
    setTargetX(Math.random() * 80 + 5);
    setTargetY(Math.random() * 60 + 5);
  };

  useEffect(() => {
    if (done) {
      const total = hits + misses;
      const accuracy = total > 0 ? Math.round((hits / total) * 100) : 0;
      const delay = Math.round((Date.now() - startTimeRef.current) / (hits || 1));
      onResult(accuracy, delay);
    }
  }, [done]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  return (
    <View style={styles.tracingContainer}>
      <Text style={styles.gameHandLabel}>🎯 Tracing Challenge — {memberName}</Text>

      {!isActive && !done && (
        <TouchableOpacity style={styles.startBtn} onPress={startTracing}>
          <Text style={styles.startBtnText}>▶️ Start Tracing</Text>
        </TouchableOpacity>
      )}

      {isActive && (
        <View style={styles.tracingArea}>
          <View style={styles.tracingStats}>
            <Text style={styles.tracingStatText}>⏱️ {timeLeft}s</Text>
            <Text style={styles.tracingStatText}>✅ {hits} hits</Text>
            <Text style={styles.tracingStatText}>❌ {misses} misses</Text>
          </View>
          <View style={styles.tracingField}>
            <TouchableOpacity
              style={[styles.tracingTarget, { left: `${targetX}%`, top: `${targetY}%` }]}
              onPress={handleTargetTap}
              activeOpacity={0.6}
            >
              <Text style={styles.tracingTargetText}>●</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {done && (
        <View style={styles.resultBox}>
          <Text style={styles.resultTime}>
            {Math.round((hits / Math.max(hits + misses, 1)) * 100)}% accuracy
          </Text>
          <Text style={styles.resultLabel}>{hits} hits out of {hits + misses}</Text>
          <TouchableOpacity style={styles.startBtn} onPress={startTracing}>
            <Text style={styles.startBtnText}>↺ Try Again</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

// ─── Main Screen ───────────────────────────────────────────────────────────
interface Props { teamId: string; teamName: string; memberNames: string[] }

export default function ReactionScreen({ teamId, teamName, memberNames }: Props) {
  const [attempts, setAttempts] = useState<ReactionAttempt[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [activeTab, setActiveTab] = useState<'phase1' | 'phase2' | 'phase3' | 'results'>('phase1');
  const [currentMemberIndex, setCurrentMemberIndex] = useState(0);
  const currentMember = memberNames[currentMemberIndex] ?? `Member ${currentMemberIndex + 1}`;

  const handleTapResult = useCallback((ms: number, hand: 'dominant' | 'non-dominant') => {
    const label = getReactionLabel(ms);
    const attempt: ReactionAttempt = {
      id: Date.now().toString(),
      memberName: currentMember,
      phase: hand === 'dominant' ? 'tap_dominant' : 'tap_non_dominant',
      reactionTimeMs: ms,
      accuracyPercent: null,
      timestamp: new Date(),
    };
    try { saveReactionAttemptLocal(teamId, attempt); } catch (e) {}
    setAttempts(prev => [...prev, attempt]);
  }, [currentMember, teamId]);

  const handleTracingResult = useCallback((accuracy: number, delay: number) => {
    const attempt: ReactionAttempt = {
      id: Date.now().toString(),
      memberName: currentMember,
      phase: 'tracing',
      reactionTimeMs: delay,
      accuracyPercent: accuracy,
      timestamp: new Date(),
    };
    try { saveReactionAttemptLocal(teamId, attempt); } catch (e) {}
    setAttempts(prev => [...prev, attempt]);
    Alert.alert('✅ Result saved!', `Accuracy: ${accuracy}%`);
  }, [currentMember, teamId]);

  const handleSubmit = useCallback(async () => {
    if (attempts.length === 0) {
      Alert.alert('No data', 'Complete at least one phase before submitting.');
      return;
    }
    setIsSaving(true);
    try {
      const result: ReactionActivityResult = { teamId, teamName, attempts, createdAt: new Date() };
      await saveReactionResult(result);
      setSubmitted(true);
      Alert.alert('✅ Submitted!', 'Results saved to cloud!');
    } catch {
      Alert.alert('Offline', 'Saved locally. Will sync when online.');
      setSubmitted(true);
    } finally {
      setIsSaving(false);
    }
  }, [attempts, teamId, teamName]);

  return (
    <View style={{ flex: 1, backgroundColor: '#f4f5f7' }}>
      <View style={styles.header}>
        <Text style={styles.title}>⚡ Activity 6 – Reaction Board Challenge</Text>
        <Text style={styles.headerSub}>Neuroscience + Mathematics</Text>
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

      {/* Phase tabs */}
      <View style={styles.tabBar}>
        {(['phase1', 'phase2', 'phase3', 'results'] as const).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'phase1' ? '✋ Phase 1'
                : tab === 'phase2' ? '🤚 Phase 2'
                : tab === 'phase3' ? '🎯 Phase 3'
                : `📊 Results (${attempts.length})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === 'phase1' && (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Phase 1 – Tap Reaction (Dominant Hand)</Text>
            <Text style={styles.phaseDesc}>
              Tap the button as soon as it appears. Tests your dominant hand reaction time.
            </Text>
            <TapReactionGame
              hand="dominant"
              memberName={currentMember}
              onResult={(ms) => handleTapResult(ms, 'dominant')}
            />
          </View>
        </ScrollView>
      )}

      {activeTab === 'phase2' && (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Phase 2 – Swap Hands (Non-Dominant)</Text>
            <Text style={styles.phaseDesc}>
              Same test with your non-dominant hand. Compare the results!
            </Text>
            <TapReactionGame
              hand="non-dominant"
              memberName={currentMember}
              onResult={(ms) => handleTapResult(ms, 'non-dominant')}
            />
          </View>
        </ScrollView>
      )}

      {activeTab === 'phase3' && (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Phase 3 – Tracing Challenge</Text>
            <Text style={styles.phaseDesc}>
              Tap the moving target as many times as possible in 15 seconds.
            </Text>
            <TracingChallenge
              memberName={currentMember}
              onResult={handleTracingResult}
            />
          </View>
        </ScrollView>
      )}

      {activeTab === 'results' && (
        <ScrollView contentContainerStyle={styles.content}>
          {attempts.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No attempts yet.</Text>
              <Text style={styles.emptySubtext}>Complete phases 1–3 first.</Text>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Results ({attempts.length})</Text>
              <View style={styles.tableHeader}>
                <Text style={[styles.thCell, { flex: 2 }]}>Member / Phase</Text>
                <Text style={[styles.thCell, { flex: 1 }]}>Time (ms)</Text>
                <Text style={[styles.thCell, { flex: 1 }]}>Rating</Text>
              </View>
              {attempts.map((a, idx) => {
                const label = getReactionLabel(a.reactionTimeMs);
                return (
                  <View key={a.id} style={[styles.tableRow, idx % 2 === 0 && styles.tableRowEven]}>
                    <View style={{ flex: 2 }}>
                      <Text style={styles.tdText}>{a.memberName}</Text>
                      <Text style={styles.tdSubtext}>{a.phase.replace(/_/g, ' ')}</Text>
                      {a.accuracyPercent !== null && (
                        <Text style={styles.tdSubtext}>Accuracy: {a.accuracyPercent}%</Text>
                      )}
                    </View>
                    <Text style={[styles.tdText, { flex: 1, fontWeight: 'bold' }]}>
                      {a.reactionTimeMs}
                    </Text>
                    <Text style={[styles.tdText, { flex: 1, color: label.color }]}>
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
  header: { backgroundColor: '#974f0c', padding: 16 },
  headerSub: { fontSize: 12, color: '#ffd8a8', marginTop: 4 },
  title: { fontSize: 15, fontWeight: 'bold', color: '#fff' },

  memberScroll: { backgroundColor: '#fff', maxHeight: 48, borderBottomWidth: 1, borderBottomColor: '#dfe1e6' },
  memberScrollContent: { paddingHorizontal: 12, gap: 8, alignItems: 'center', paddingVertical: 8 },
  memberBtn: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: '#dfe1e6', backgroundColor: '#fafbfc' },
  memberBtnActive: { backgroundColor: '#974f0c', borderColor: '#974f0c' },
  memberBtnText: { fontSize: 13, color: '#42526e', fontWeight: '600' },
  memberBtnTextActive: { color: '#fff' },

  tabBar: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#dfe1e6' },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  tabActive: { borderBottomWidth: 3, borderBottomColor: '#974f0c' },
  tabText: { fontSize: 11, color: '#6b778c', fontWeight: '600' },
  tabTextActive: { color: '#974f0c' },

  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#172b4d', marginBottom: 8, borderLeftWidth: 4, borderLeftColor: '#974f0c', paddingLeft: 8 },
  phaseDesc: { fontSize: 13, color: '#42526e', marginBottom: 16, lineHeight: 20 },

  gameBox: { alignItems: 'center', gap: 12 },
  gameHandLabel: { fontSize: 13, fontWeight: '700', color: '#172b4d', marginBottom: 8 },
  startBtn: { backgroundColor: '#974f0c', borderRadius: 8, paddingVertical: 12, paddingHorizontal: 32 },
  startBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  tooEarlyText: { color: '#e74c3c', fontWeight: '600', fontSize: 13 },

  waitBox: { width: '100%', height: 140, backgroundColor: '#dfe1e6', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  waitText: { fontSize: 20, fontWeight: 'bold', color: '#42526e' },
  waitSubtext: { fontSize: 13, color: '#6b778c', marginTop: 4 },

  tapBox: { width: 200, height: 140, backgroundColor: '#27ae60', borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tapText: { fontSize: 36, fontWeight: 'bold', color: '#fff' },

  resultBox: { alignItems: 'center', gap: 8, padding: 16, backgroundColor: '#f4f5f7', borderRadius: 12, width: '100%' },
  resultTime: { fontSize: 36, fontWeight: 'bold', color: '#172b4d' },
  resultLabel: { fontSize: 16, fontWeight: '600' },

  tracingContainer: { gap: 12 },
  tracingArea: { gap: 8 },
  tracingStats: { flexDirection: 'row', justifyContent: 'space-around' },
  tracingStatText: { fontSize: 14, fontWeight: '700', color: '#172b4d' },
  tracingField: { height: 200, backgroundColor: '#eae6ff', borderRadius: 12, position: 'relative', overflow: 'hidden' },
  tracingTarget: { position: 'absolute', width: 44, height: 44, borderRadius: 22, backgroundColor: '#403294', alignItems: 'center', justifyContent: 'center' },
  tracingTargetText: { color: '#fff', fontSize: 20 },

  tableHeader: { flexDirection: 'row', backgroundColor: '#974f0c', borderRadius: 6, padding: 8, marginBottom: 4 },
  thCell: { fontSize: 11, color: '#fff', fontWeight: '700' },
  tableRow: { flexDirection: 'row', padding: 8, borderBottomWidth: 1, borderBottomColor: '#f4f5f7', alignItems: 'center' },
  tableRowEven: { backgroundColor: '#fafbfc' },
  tdText: { fontSize: 12, color: '#172b4d' },
  tdSubtext: { fontSize: 10, color: '#6b778c', marginTop: 2 },

  button: { borderRadius: 8, padding: 14, alignItems: 'center', marginTop: 4 },
  buttonSubmit: { backgroundColor: '#6554c0', marginBottom: 8 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  successBox: { backgroundColor: '#e3fcef', borderRadius: 8, padding: 14, alignItems: 'center' },
  successText: { color: '#006644', fontWeight: '700', fontSize: 15 },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 16, color: '#6b778c', fontWeight: '600' },
  emptySubtext: { fontSize: 13, color: '#aaa', marginTop: 4 },
});
