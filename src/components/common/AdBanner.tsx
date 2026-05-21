// src/components/common/AdBanner.tsx
// AdMob은 빌드된 APK/IPA에서만 동작 - Expo Go에서는 placeholder 표시
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function AdBanner() {
  // Expo Go 환경에서는 placeholder만 표시
  // 실제 APK 빌드 후에는 real AdMob으로 교체
  if (__DEV__) {
    return (
      <View style={styles.placeholder}>
        <Text style={styles.placeholderText}>📢 Ad Banner (APK build only)</Text>
      </View>
    );
  }

  // Production APK 빌드에서만 실제 AdMob 로드
  try {
    const { BannerAd, BannerAdSize, TestIds } =
      require('react-native-google-mobile-ads');
    const BANNER_ID = 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX';
    return (
      <View style={styles.container}>
        <BannerAd
          unitId={BANNER_ID}
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          requestOptions={{ requestNonPersonalizedAdsOnly: true }}
          onAdFailedToLoad={() => {}}
        />
      </View>
    );
  } catch (e) {
    return null;
  }
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: 4 },
  placeholder: {
    backgroundColor: '#f4f5f7',
    borderWidth: 1,
    borderColor: '#dfe1e6',
    borderStyle: 'dashed',
    borderRadius: 6,
    padding: 8,
    alignItems: 'center',
    marginVertical: 8,
  },
  placeholderText: { fontSize: 11, color: '#aaa' },
});
