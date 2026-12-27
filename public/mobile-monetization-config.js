// Centralized AdMob & Google Play Billing config for Paragon Parlor
// LIVE IDs: Paragon Parlor Android AdMob app and interstitial unit (Crucible Works LLC, pub-9080659165255670).
// iOS builds use the separate Paragon Parlor iOS AdMob IDs from crucible-ios/paragon-parlor/ios-config.json.
window.CRUCIBLE_MONETIZATION_CONFIG = {
  ADMOB_APP_ID: "ca-app-pub-9080659165255670~1278426526",
  INTERSTITIAL_AD_UNIT_ID: "ca-app-pub-9080659165255670/8442600671",
  PRODUCT_ID: "remove_ads",
  PRICE_LABEL: "$6.99",
  COOLDOWN_SECONDS: 105,
  SKIP_FIRST_UNITS: 1,
  MOUNT_SELECTORS: ["#parlor-iap-lobby", "#parlor-iap-shop"]
};
