(function () {
  "use strict";

  var cfg = window.CRUCIBLE_MONETIZATION_CONFIG || {
    ADMOB_APP_ID: "ca-app-pub-9080659165255670~6976054880",
    INTERSTITIAL_AD_UNIT_ID: "ca-app-pub-9080659165255670/6780100416",
    PRODUCT_ID: "remove_ads",
    PRICE_LABEL: "$6.99",
    COOLDOWN_SECONDS: 105,
    SKIP_FIRST_UNITS: 1,
    MOUNT_SELECTORS: []
  };

  function isNative() {
    return !!(
      window.Capacitor &&
      typeof window.Capacitor.isNativePlatform === "function" &&
      window.Capacitor.isNativePlatform()
    );
  }

  function getPlugin() {
    if (!isNative()) return null;
    return (window.Capacitor.Plugins && window.Capacitor.Plugins.CrucibleMonetization) || null;
  }

  var state = {
    initialized: false,
    adsRemoved: false,
    price: cfg.PRICE_LABEL || "$6.99",
    lastAdAtMs: 0,
    completedCount: 0,
    busy: false,
    adActive: false,
    backgrounded: false,
    lifecyclePaused: false
  };

  var lifecycleHooks = {
    pause: null,
    resume: null
  };

  function syncLifecycle(reason) {
    var shouldPause = state.adActive || state.backgrounded;
    if (shouldPause && !state.lifecyclePaused) {
      state.lifecyclePaused = true;
      if (typeof lifecycleHooks.pause === "function") {
        try {
          lifecycleHooks.pause(reason);
        } catch (err) {
          /* ignore hook errors */
        }
      }
    } else if (!shouldPause && state.lifecyclePaused) {
      state.lifecyclePaused = false;
      if (typeof lifecycleHooks.resume === "function") {
        try {
          lifecycleHooks.resume(reason);
        } catch (err) {
          /* ignore hook errors */
        }
      }
    }
  }

  function setBackgrounded(bg, reason) {
    if (state.backgrounded === !!bg) return;
    state.backgrounded = !!bg;
    syncLifecycle(reason || (bg ? "background" : "foreground"));
  }

  function setAdActive(active, reason) {
    if (state.adActive === !!active) return;
    state.adActive = !!active;
    syncLifecycle(reason || (active ? "interstitial_open" : "interstitial_close"));
  }

  function bindLifecycleListeners() {
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", function () {
        setBackgrounded(document.hidden, document.hidden ? "visibility_hidden" : "visibility_visible");
      });
    }
    if (typeof window !== "undefined") {
      // iOS WKWebView & Safari reliably fire pagehide/pageshow when backgrounding/foregrounding
      window.addEventListener("pagehide", function () {
        setBackgrounded(true, "pagehide");
      });
      window.addEventListener("pageshow", function () {
        if (typeof document === "undefined" || !document.hidden) {
          setBackgrounded(false, "pageshow");
        }
      });
      window.addEventListener("blur", function () {
        if (isNative() && typeof document !== "undefined" && document.hidden) {
          setBackgrounded(true, "blur");
        }
      });
    }
    var appPlugin =
      window.Capacitor &&
      window.Capacitor.Plugins &&
      window.Capacitor.Plugins.App;
    if (appPlugin && typeof appPlugin.addListener === "function") {
      appPlugin.addListener("appStateChange", function (ev) {
        if (ev && typeof ev.isActive === "boolean") {
          setBackgrounded(!ev.isActive, ev.isActive ? "app_active" : "app_inactive");
        }
      });
    }
  }

  function injectStyles() {
    if (document.getElementById("crucible-iap-styles")) return;
    var style = document.createElement("style");
    style.id = "crucible-iap-styles";
    style.textContent = [
      ".crucible-iap-bar{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;margin-top:12px;width:100%;z-index:20;pointer-events:auto}",
      ".crucible-iap-bar.hidden{display:none!important}",
      ".crucible-iap-btn{appearance:none;border:1px solid rgba(255,255,255,0.22);border-radius:10px;padding:9px 14px;font:600 13px/1.15 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;cursor:pointer;letter-spacing:0.02em;transition:transform .1s ease,opacity .15s ease}",
      ".crucible-iap-btn:active{transform:scale(0.97)}",
      ".crucible-iap-btn.primary{background:linear-gradient(180deg,#ffad3b,#e07b16);color:#1a0d05;border-color:#ffc978;box-shadow:0 2px 10px rgba(0,0,0,0.35)}",
      ".crucible-iap-btn.secondary{background:rgba(20,20,28,0.82);color:#e9e4dc}",
      ".crucible-iap-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:rgba(16,16,22,0.94);color:#fff;border:1px solid rgba(255,255,255,0.18);border-radius:10px;padding:10px 16px;font:600 13px/1.3 system-ui,sans-serif;z-index:99999;pointer-events:none;box-shadow:0 6px 24px rgba(0,0,0,0.45)}"
    ].join("");
    document.head.appendChild(style);
  }

  function showToast(msg) {
    var existing = document.getElementById("crucible-iap-toast");
    if (existing) existing.remove();
    var el = document.createElement("div");
    el.id = "crucible-iap-toast";
    el.className = "crucible-iap-toast";
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2600);
  }

  function updateBars() {
    var bars = document.querySelectorAll(".crucible-iap-bar");
    for (var i = 0; i < bars.length; i++) {
      bars[i].classList.toggle("hidden", !isNative() || state.adsRemoved);
      var buyBtn = bars[i].querySelector(".crucible-iap-buy");
      if (buyBtn) {
        buyBtn.textContent = "Remove Ads (" + state.price + ")";
      }
    }
  }

  function stopEvt(e) {
    e.stopPropagation();
  }

  function mountBars() {
    if (!isNative()) return;
    injectStyles();
    var selectors = cfg.MOUNT_SELECTORS || [];
    for (var i = 0; i < selectors.length; i++) {
      var host = document.querySelector(selectors[i]);
      if (!host || host.querySelector(".crucible-iap-bar")) continue;
      var bar = document.createElement("div");
      bar.className = "crucible-iap-bar" + (state.adsRemoved ? " hidden" : "");
      bar.addEventListener("touchstart", stopEvt, { passive: true });
      bar.addEventListener("pointerdown", stopEvt);
      bar.addEventListener("click", stopEvt);

      var buyBtn = document.createElement("button");
      buyBtn.type = "button";
      buyBtn.className = "crucible-iap-btn primary crucible-iap-buy";
      buyBtn.textContent = "Remove Ads (" + state.price + ")";
      buyBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        api.purchaseRemoveAds();
      });

      var restoreBtn = document.createElement("button");
      restoreBtn.type = "button";
      restoreBtn.className = "crucible-iap-btn secondary crucible-iap-restore";
      restoreBtn.textContent = "Restore Purchases";
      restoreBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        api.restorePurchases();
      });

      bar.appendChild(buyBtn);
      bar.appendChild(restoreBtn);
      host.appendChild(bar);
    }
    updateBars();
  }

  var api = {
    isNative: isNative,
    isAdsRemoved: function () {
      return state.adsRemoved;
    },
    isLifecyclePaused: function () {
      return state.lifecyclePaused;
    },
    remountBars: function () {
      mountBars();
    },
    setLifecycleHooks: function (hooks) {
      if (!hooks) return;
      if (typeof hooks.pause === "function") lifecycleHooks.pause = hooks.pause;
      if (typeof hooks.resume === "function") lifecycleHooks.resume = hooks.resume;
      if (state.lifecyclePaused && typeof lifecycleHooks.pause === "function") {
        try {
          lifecycleHooks.pause("late_register");
        } catch (err) {
          /* ignore */
        }
      }
    },
    init: function () {
      if (!isNative() || state.initialized) return Promise.resolve({ native: false });
      state.initialized = true;
      var plugin = getPlugin();
      if (!plugin) return Promise.resolve({ native: false });

      if (typeof plugin.addListener === "function") {
        plugin.addListener("entitlementChanged", function (ev) {
          if (ev && typeof ev.adsRemoved === "boolean") {
            state.adsRemoved = ev.adsRemoved;
          }
          if (ev && ev.price) {
            state.price = ev.price;
          }
          updateBars();
        });
        plugin.addListener("interstitialOpened", function () {
          setAdActive(true, "interstitial_opened");
        });
        plugin.addListener("interstitialClosed", function () {
          setAdActive(false, "interstitial_closed");
        });
      }

      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", mountBars);
      } else {
        mountBars();
      }

      return plugin
        .initialize({
          interstitialAdUnitId: cfg.INTERSTITIAL_AD_UNIT_ID,
          productId: cfg.PRODUCT_ID || "remove_ads"
        })
        .then(function (res) {
          if (res) {
            state.adsRemoved = !!res.adsRemoved;
            if (res.price) state.price = res.price;
          }
          mountBars();
          updateBars();
          return res;
        })
        .catch(function () {
          return { native: true, adsRemoved: state.adsRemoved };
        });
    },
    maybeShowInterstitial: function (opts) {
      if (!isNative() || state.adsRemoved) return Promise.resolve({ shown: false });
      var plugin = getPlugin();
      if (!plugin) return Promise.resolve({ shown: false });

      opts = opts || {};
      state.completedCount += 1;
      var unitNumber = typeof opts.level === "number" && opts.level > 0 ? opts.level : state.completedCount;
      var skipUnits = typeof cfg.SKIP_FIRST_UNITS === "number" ? cfg.SKIP_FIRST_UNITS : 1;
      if (unitNumber <= skipUnits) {
        return Promise.resolve({ shown: false, reason: "first_level_skipped" });
      }

      var now = Date.now();
      var cooldownMs = (cfg.COOLDOWN_SECONDS || 105) * 1000;
      if (state.lastAdAtMs > 0 && now - state.lastAdAtMs < cooldownMs) {
        return Promise.resolve({ shown: false, reason: "cooldown" });
      }

      setAdActive(true, "interstitial_request");

      return Promise.resolve()
        .then(function () {
          return plugin.showInterstitial();
        })
        .then(function (res) {
          if (res && res.shown) {
            state.lastAdAtMs = Date.now();
          }
          setAdActive(false, "interstitial_settled");
          return res || { shown: false };
        })
        .catch(function () {
          setAdActive(false, "interstitial_error");
          return { shown: false };
        });
    },
    purchaseRemoveAds: function () {
      if (!isNative() || state.busy) return Promise.resolve({ purchased: false });
      var plugin = getPlugin();
      if (!plugin) return Promise.resolve({ purchased: false });
      state.busy = true;
      return plugin
        .purchaseRemoveAds()
        .then(function (res) {
          state.busy = false;
          if (res && (res.purchased || res.adsRemoved)) {
            state.adsRemoved = true;
            updateBars();
            showToast("Ads removed! Thank you for supporting Crucible Works.");
          } else if (res && !res.canceled && res.message) {
            showToast(res.message);
          }
          return res;
        })
        .catch(function () {
          state.busy = false;
          showToast("Unable to complete purchase right now.");
          return { purchased: false };
        });
    },
    restorePurchases: function () {
      if (!isNative() || state.busy) return Promise.resolve({ restored: false });
      var plugin = getPlugin();
      if (!plugin) return Promise.resolve({ restored: false });
      state.busy = true;
      return plugin
        .restorePurchases()
        .then(function (res) {
          state.busy = false;
          if (res && (res.restored || res.adsRemoved)) {
            state.adsRemoved = true;
            updateBars();
            showToast("Purchases restored — ads removed!");
          } else {
            showToast("No previous Remove Ads purchase found.");
          }
          return res;
        })
        .catch(function () {
          state.busy = false;
          showToast("Could not check purchases right now.");
          return { restored: false };
        });
    }
  };

  if (window.CrucibleGameLifecycle) {
    api.setLifecycleHooks(window.CrucibleGameLifecycle);
  }
  bindLifecycleListeners();
  window.CrucibleMonetization = api;
  api.init();
})();
