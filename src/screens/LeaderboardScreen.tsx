// src/screens/LeaderboardScreen.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, ActivityIndicator, RefreshControl,
} from 'react-native';
import { fetchAllLeaderboardsParallel } from '../utils/parallelUtils';

interface LeaderboardEntry {
  teamName: string;
  teamId: string;
  score: number;
  detail: string;
  activity: string;
  emoji: string;
  createdAt: Date;
}

// ─── Score calculators ─────────────────────────────────────────────────────
function calcParachuteScore(attempts: any[]): number {
  if (!attempts?.length) return 0;
  // Lower G-force = better score
  const best = Math.min(...attempts.map((a: any) => a.gForce ?? 999));
  if (best === 999) return attempts.length * 20;
  return Math.min(Math.round((1 - Math.min(best / 50, 1)) * 80) + attempts.length * 10, 100);
}

function calcSoundScore(measurements: any[]): number {
  if (!measurements?.length) return 0;
  return Math.min(measurements.length * 15, 100);
}

function calcFanScore(designs: any[]): number {
  if (!designs?.length) return 0;
  const correct = designs.filter((d: any) => d.wasRight).length;
  return Math.min(designs.length * 20 + correct * 10, 100);
}

function calcEarthquakeScore(designs: any[]): number {
  if (!designs?.length) return 0;
  const best = Math.min(...designs.map((d: any) => d.peakMagnitude ?? 999));
  if (best === 999) return designs.length * 20;
  return Math.min(Math.round((1 - Math.min(best, 1)) * 80) + designs.length * 10, 100);
}

function calcStretchScore(attempts: any[]): number {
  if (!attempts?.length) return 0;
  const avgSmoothness = attempts.reduce((a: number, b: any) => a + (b.averageSmoothness ?? 0), 0) / attempts.length;
  return Math.min(Math.round(avgSmoothness), 100);
}

function calcReactionScore(attempts: any[]): number {
  if (!attempts?.length) return 0;
  const tapAttempts = attempts.filter((a: any) => a.phase !== 'tracing');
  if (!tapAttempts.length) return attempts.length * 10;
  const avgMs = tapAttempts.reduce((a: number, b: any) => a + b.reactionTimeMs, 0) / tapAttempts.length;
  return Math.min(Math.round((1 - Math.min(avgMs / 500, 1)) * 90) + 10, 100);
}

function calcBreathingScore(attempts: any[]): number {
  if (!attempts?.length) return 0;
  return Math.min(attempts.length * 25, 100);
}

// ─── Activity filter tabs ──────────────────────────────────────────────────
const ACTIVITY_TABS = [
  { key: 'all',        label: 'All',        emoji: '🏆' },
  { key: 'parachute',  label: 'Parachute',  emoji: '🪂' },
  { key: 'sound',      label: 'Sound',      emoji: '🔊' },
  { key: 'handfan',    label: 'Hand Fan',   emoji: '🌬️' },
  { key: 'earthquake', label: 'Quake',      emoji: '🏗️' },
  { key: 'stretch',    label: 'Stretch',    emoji: '🤸' },
  { key: 'reaction',   label: 'Reaction',   emoji: '⚡' },
  { key: 'breathing',  label: 'Breathing',  emoji: '🫁' },
];

function getRankBadge(rank: number): { emoji: string; color: string } {
  if (rank === 1) return { emoji: '🥇', color: '#f6c000' };
  if (rank === 2) return { emoji: '🥈', color: '#aaa' };
  if (rank === 3) return { emoji: '🥉', color: '#cd7f32' };
  return { emoji: `#${rank}`, color: '#6b778c' };
}

export default function LeaderboardScreen() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('all');
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);

    try {
      const { parachute, sound, handFan, earthquake, stretch, reaction, breathing } =
        await fetchAllLeaderboardsParallel();

      const allEntries: LeaderboardEntry[] = [];

      // Parachute entries
      parachute.forEach((r: any) => {
        allEntries.push({
          teamName: r.teamName, teamId: r.teamId,
          score: calcParachuteScore(r.attempts),
          detail: `${r.attempts?.length ?? 0} drops`,
          activity: 'parachute', emoji: '🪂', createdAt: r.createdAt,
        });
      });

      // Sound entries
      sound.forEach((r: any) => {
        allEntries.push({
          teamName: r.teamName, teamId: r.teamId,
          score: calcSoundScore(r.measurements),
          detail: `${r.measurements?.length ?? 0} measurements`,
          activity: 'sound', emoji: '🔊', createdAt: r.createdAt,
        });
      });

      // Hand Fan entries
      handFan.forEach((r: any) => {
        allEntries.push({
          teamName: r.teamName, teamId: r.teamId,
          score: calcFanScore(r.designs),
          detail: `${r.designs?.length ?? 0} designs`,
          activity: 'handfan', emoji: '🌬️', createdAt: r.createdAt,
        });
      });

      // Earthquake entries
      earthquake.forEach((r: any) => {
        allEntries.push({
          teamName: r.teamName, teamId: r.teamId,
          score: calcEarthquakeScore(r.designs),
          detail: `${r.designs?.length ?? 0} structures`,
          activity: 'earthquake', emoji: '🏗️', createdAt: r.createdAt,
        });
      });

      // Stretch entries
      stretch.forEach((r: any) => {
        allEntries.push({
          teamName: r.teamName, teamId: r.teamId,
          score: calcStretchScore(r.attempts),
          detail: `${r.attempts?.length ?? 0} attempts`,
          activity: 'stretch', emoji: '🤸', createdAt: r.createdAt,
        });
      });

      // Reaction entries
      reaction.forEach((r: any) => {
        allEntries.push({
          teamName: r.teamName, teamId: r.teamId,
          score: calcReactionScore(r.attempts),
          detail: `${r.attempts?.length ?? 0} attempts`,
          activity: 'reaction', emoji: '⚡', createdAt: r.createdAt,
        });
      });

      // Breathing entries
      breathing.forEach((r: any) => {
        allEntries.push({
          teamName: r.teamName, teamId: r.teamId,
          score: calcBreathingScore(r.attempts),
          detail: `${r.attempts?.length ?? 0} sessions`,
          activity: 'breathing', emoji: '🫁', createdAt: r.createdAt,
        });
      });

      allEntries.sort((a, b) => b.score - a.score);
      setEntries(allEntries);
    } catch (e) {
      setError('Could not load leaderboard. Check your connection.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => { loadLeaderboard(); }, [loadLeaderboard]);

  const filtered = activeTab === 'all'
    ? entries
    : entries.filter(e => e.activity === activeTab);

  return (
    <View style={{ flex: 1, backgroundColor: '#f4f5f7' }}>
      {/* Activity filter tabs */}
      <ScrollView
        horizontal showsHorizontalScrollIndicator={false}
        style={styles.tabScroll} contentContainerStyle={styles.tabScrollContent}
      >
        {ACTIVITY_TABS.map(tab => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, activeTab === tab.key && styles.tabActive]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text style={styles.tabEmoji}>{tab.emoji}</Text>
            <Text style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#0052cc" />
          <Text style={styles.loadingText}>Loading leaderboard...</Text>
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorEmoji}>📡</Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => loadLeaderboard()}>
            <Text style={styles.retryBtnText}>↺ Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => loadLeaderboard(true)}
              colors={['#0052cc']}
            />
          }
        >
          {filtered.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🏆</Text>
              <Text style={styles.emptyText}>No results yet!</Text>
              <Text style={styles.emptySubtext}>
                Complete an activity to appear on the leaderboard.
              </Text>
            </View>
          ) : (
            <>
              {/* Top 3 podium */}
              {activeTab === 'all' && filtered.length >= 3 && (
                <View style={styles.podiumContainer}>
                  <View style={[styles.podiumItem, { marginTop: 20 }]}>
                    <Text style={styles.podiumEmoji}>🥈</Text>
                    <Text style={styles.podiumName} numberOfLines={1}>{filtered[1].teamName}</Text>
                    <View style={[styles.podiumBlock, styles.podiumBlock2]}>
                      <Text style={styles.podiumScore}>{filtered[1].score}</Text>
                      <Text style={styles.podiumRank}>2nd</Text>
                    </View>
                  </View>
                  <View style={styles.podiumItem}>
                    <Text style={styles.podiumEmoji}>🥇</Text>
                    <Text style={styles.podiumName} numberOfLines={1}>{filtered[0].teamName}</Text>
                    <View style={[styles.podiumBlock, styles.podiumBlock1]}>
                      <Text style={styles.podiumScore}>{filtered[0].score}</Text>
                      <Text style={styles.podiumRank}>1st</Text>
                    </View>
                  </View>
                  <View style={[styles.podiumItem, { marginTop: 36 }]}>
                    <Text style={styles.podiumEmoji}>🥉</Text>
                    <Text style={styles.podiumName} numberOfLines={1}>{filtered[2].teamName}</Text>
                    <View style={[styles.podiumBlock, styles.podiumBlock3]}>
                      <Text style={styles.podiumScore}>{filtered[2].score}</Text>
                      <Text style={styles.podiumRank}>3rd</Text>
                    </View>
                  </View>
                </View>
              )}

              {/* Full list */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {activeTab === 'all'
                    ? '🏆 All Activities'
                    : `${ACTIVITY_TABS.find(t => t.key === activeTab)?.emoji} ${ACTIVITY_TABS.find(t => t.key === activeTab)?.label}`
                  } Rankings
                </Text>
                <View style={styles.tableHeader}>
                  <Text style={[styles.thCell, { width: 36 }]}>#</Text>
                  <Text style={[styles.thCell, { flex: 2 }]}>Team</Text>
                  <Text style={[styles.thCell, { flex: 1 }]}>Activity</Text>
                  <Text style={[styles.thCell, { flex: 1, textAlign: 'right' }]}>Score</Text>
                </View>
                {filtered.map((entry, idx) => {
                  const badge = getRankBadge(idx + 1);
                  return (
                    <View key={`${entry.teamId}-${entry.activity}-${idx}`}
                      style={[styles.tableRow, idx % 2 === 0 && styles.tableRowEven]}
                    >
                      <View style={{ width: 36, alignItems: 'center' }}>
                        {idx < 3
                          ? <Text style={styles.rankEmoji}>{badge.emoji}</Text>
                          : <Text style={[styles.rankNumber, { color: badge.color }]}>{badge.emoji}</Text>
                        }
                      </View>
                      <View style={{ flex: 2 }}>
                        <Text style={styles.tdTeamName}>{entry.teamName}</Text>
                        <Text style={styles.tdDetail}>{entry.detail}</Text>
                      </View>
                      <Text style={[styles.tdText, { flex: 1 }]}>
                        {entry.emoji} {entry.activity}
                      </Text>
                      <View style={{ flex: 1, alignItems: 'flex-end' }}>
                        <Text style={styles.tdScore}>{entry.score}</Text>
                        <View style={styles.scoreBar}>
                          <View style={[styles.scoreBarFill, { width: `${entry.score}%` as any }]} />
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
              <Text style={styles.pullHint}>↓ Pull down to refresh</Text>
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { color: '#6b778c', marginTop: 12, fontSize: 14 },
  errorEmoji: { fontSize: 48, marginBottom: 12 },
  errorText: { color: '#e74c3c', fontSize: 14, textAlign: 'center', marginBottom: 12 },
  retryBtn: { backgroundColor: '#0052cc', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 10 },
  retryBtnText: { color: '#fff', fontWeight: '700' },
  tabScroll: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#dfe1e6', maxHeight: 56 },
  tabScrollContent: { paddingHorizontal: 12, gap: 8, alignItems: 'center', paddingVertical: 8 },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#f4f5f7', borderWidth: 1, borderColor: '#dfe1e6' },
  tabActive: { backgroundColor: '#0052cc', borderColor: '#0052cc' },
  tabEmoji: { fontSize: 13 },
  tabText: { fontSize: 12, color: '#42526e', fontWeight: '600' },
  tabTextActive: { color: '#fff' },
  podiumContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', marginBottom: 20, gap: 8 },
  podiumItem: { flex: 1, alignItems: 'center' },
  podiumEmoji: { fontSize: 28, marginBottom: 4 },
  podiumName: { fontSize: 11, fontWeight: '700', color: '#172b4d', marginBottom: 4, textAlign: 'center' },
  podiumBlock: { width: '100%', alignItems: 'center', borderRadius: 8, paddingVertical: 10 },
  podiumBlock1: { backgroundColor: '#f6c000', height: 80 },
  podiumBlock2: { backgroundColor: '#c0c0c0', height: 64 },
  podiumBlock3: { backgroundColor: '#cd7f32', height: 52 },
  podiumScore: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  podiumRank: { fontSize: 11, color: '#fff', fontWeight: '600' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#172b4d', marginBottom: 12, borderLeftWidth: 4, borderLeftColor: '#0052cc', paddingLeft: 8 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#0052cc', borderRadius: 6, padding: 8, marginBottom: 4 },
  thCell: { fontSize: 11, color: '#fff', fontWeight: '700' },
  tableRow: { flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: '#f4f5f7', alignItems: 'center' },
  tableRowEven: { backgroundColor: '#fafbfc' },
  rankEmoji: { fontSize: 18 },
  rankNumber: { fontSize: 13, fontWeight: '700' },
  tdTeamName: { fontSize: 13, fontWeight: '600', color: '#172b4d' },
  tdDetail: { fontSize: 10, color: '#6b778c', marginTop: 2 },
  tdText: { fontSize: 12, color: '#42526e' },
  tdScore: { fontSize: 16, fontWeight: 'bold', color: '#0052cc' },
  scoreBar: { width: 48, height: 4, backgroundColor: '#dfe1e6', borderRadius: 2, marginTop: 3, overflow: 'hidden' },
  scoreBarFill: { height: '100%', backgroundColor: '#0052cc', borderRadius: 2 },
  emptyState: { alignItems: 'center', paddingVertical: 80 },
  emptyEmoji: { fontSize: 64, marginBottom: 16 },
  emptyText: { fontSize: 18, fontWeight: '700', color: '#6b778c' },
  emptySubtext: { fontSize: 14, color: '#aaa', marginTop: 8, textAlign: 'center' },
  pullHint: { textAlign: 'center', fontSize: 12, color: '#aaa', marginBottom: 20 },
});
