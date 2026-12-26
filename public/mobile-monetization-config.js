// Centralized AdMob & Google Play Billing config for Paragon Parlor
// TEST IDs: Paragon Parlor is not registered in AdMob yet. These are Google's official
// sample/test AdMob IDs. SWAP ONLY THE TWO IDs BELOW WITH LIVE ADMOB IDs BEFORE PRODUCTION UPLOAD:
window.CRUCIBLE_MONETIZATION_CONFIG = {
  ADMOB_APP_ID: "ca-app-pub-3940256099942544~3347511713",
  INTERSTITIAL_AD_UNIT_ID: "ca-app-pub-3940256099942544/1033173712",
  PRODUCT_ID: "remove_ads",
  PRICE_LABEL: "$6.99",
  COOLDOWN_SECONDS: 105,
  SKIP_FIRST_UNITS: 1,
  MOUNT_SELECTORS: ["#parlor-iap-lobby", "#parlor-iap-shop"]
};
