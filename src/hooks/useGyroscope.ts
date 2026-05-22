// src/hooks/useGyroscope.ts
import { useState, useEffect, useRef, useCallback } from 'react';
import { Gyroscope } from 'expo-sensors';

interface GyroscopeData {
  x: number;
  y: number;
  z: number;
}

export function useGyroscope(sampleRate: number = 100) {
  const [data, setData] = useState<GyroscopeData>({ x: 0, y: 0, z: 0 });
  const [rotationRate, setRotationRate] = useState(0);
  const [smoothnessScore, setSmoothnessScore] = useState(100);
  const [peakRotationRate, setPeakRotationRate] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  const subscriptionRef = useRef<any>(null);
  const prevRateRef = useRef(0);
  const smoothnessWindowRef = useRef<number[]>([]);
  const peakRef = useRef(0);

  useEffect(() => {
    (async () => {
      const { status } = await Gyroscope.requestPermissionsAsync();
      setHasPermission(status === 'granted');
    })();
    return () => stop();
  }, []);

  const start = useCallback(() => {
    Gyroscope.setUpdateInterval(sampleRate);
    prevRateRef.current = 0;
    smoothnessWindowRef.current = [];
    peakRef.current = 0;
    setPeakRotationRate(0);
    setSmoothnessScore(100);

    subscriptionRef.current = Gyroscope.addListener(gyroData => {
      const rate = Math.sqrt(gyroData.x ** 2 + gyroData.y ** 2 + gyroData.z ** 2);
      const roundedRate = Math.round(rate * 1000) / 1000;

      // Track peak
      if (rate > peakRef.current) {
        peakRef.current = rate;
        setPeakRotationRate(Math.round(rate * 1000) / 1000);
      }

      // Smoothness: measure jerk (rate of change of rotation)
      const jerk = Math.abs(rate - prevRateRef.current);
      prevRateRef.current = rate;

      // Rolling window of last 10 jerk values
      const window = smoothnessWindowRef.current;
      window.push(jerk);
      if (window.length > 10) window.shift();

      const avgJerk = window.reduce((a, b) => a + b, 0) / window.length;
      // Map avgJerk to smoothness: 0 jerk = 100, 2+ jerk = 0
      const smoothness = Math.max(0, Math.round(100 - (avgJerk / 2) * 100));

      setData(gyroData);
      setRotationRate(roundedRate);
      setSmoothnessScore(smoothness);
      setIsActive(true);
    });
  }, [sampleRate]);

  const stop = useCallback(() => {
    if (subscriptionRef.current) {
      subscriptionRef.current.remove();
      subscriptionRef.current = null;
    }
    setIsActive(false);
  }, []);

  const reset = useCallback(() => {
    prevRateRef.current = 0;
    smoothnessWindowRef.current = [];
    peakRef.current = 0;
    setPeakRotationRate(0);
    setSmoothnessScore(100);
    setRotationRate(0);
  }, []);

  return {
    data,
    rotationRate,
    smoothnessScore,   // ✅ exported for StretchScreen
    peakRotationRate,  // ✅ exported for StretchScreen
    isActive,
    hasPermission,
    start,
    stop,
    reset,             // ✅ exported for reset between attempts
  };
}