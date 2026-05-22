// src/components/common/AdBanner.tsx
import React from 'react';
import { View, StyleSheet, Text } from 'react-native';

const BANNER_ID = 'ca-app-pub-7811468202724510/4391422756';

export default function AdBanner() {
  if (__DEV__) {
    // Expo Go 개발 환경에서는 placeholder 표시
    return (
      <View style={styles.placeholder}>
        <Text style={styles.placeholderText}>📢 Ad Banner</Text>
      </View>
    );
  }

  // 실제 APK 빌드에서만 AdMob 광고 로드
  try {
    const { BannerAd, BannerAdSize } = require('react-native-google-mobile-ads');
    return (
      <View style={styles.container}>
        <BannerAd
          unitId={BANNER_ID}
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          requestOptions={{ requestNonPersonalizedAdsOnly: true }}
          onAdFailedToLoad={(error: any) => {
            console.warn('Ad failed to load:', error);
          }}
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
