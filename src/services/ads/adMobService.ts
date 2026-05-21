// src/services/ads/adMobService.ts
import {
  AdEventType,
  BannerAd,
  BannerAdSize,
  InterstitialAd,
  TestIds,
} from 'react-native-google-mobile-ads';

const IS_DEV = __DEV__;

export const BANNER_AD_UNIT_ID = IS_DEV
  ? TestIds.BANNER
  : 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX'; // Replace with real ID

export const INTERSTITIAL_AD_UNIT_ID = IS_DEV
  ? TestIds.INTERSTITIAL
  : 'ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX'; // Replace with real ID

// ─── Load interstitial ad ─────────────────────────────────────────────────
export function createInterstitialAd(): InterstitialAd {
  return InterstitialAd.createForAdRequest(INTERSTITIAL_AD_UNIT_ID, {
    requestNonPersonalizedAdsOnly: true,
  });
}

// ─── Show interstitial between activities ─────────────────────────────────
export async function showInterstitialAd(): Promise<void> {
  return new Promise((resolve) => {
    try {
      const interstitial = createInterstitialAd();

      interstitial.addAdEventListener(AdEventType.LOADED, () => {
        interstitial.show();
      });

      interstitial.addAdEventListener(AdEventType.CLOSED, () => {
        resolve();
      });

      interstitial.addAdEventListener(AdEventType.ERROR, () => {
        resolve(); // Silently fail - don't block user
      });

      interstitial.load();
    } catch (e) {
      resolve(); // Silently fail
    }
  });
}

export { BannerAd, BannerAdSize, TestIds };
