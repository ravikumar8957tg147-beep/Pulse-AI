(function () {
  var cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;
  var P = cap.Plugins || {};
  var SR = P.SpeechRecognition;
  var TTS = P.TextToSpeech;
  if (!SR) return;

  // ---- Mic: native speech recognition ----
  function NativeSpeechRecognition() {
    this.lang = "en-US";
    this.continuous = false;
    this.interimResults = false;
    this.maxAlternatives = 1;
    this.onstart = null;
    this.onresult = null;
    this.onerror = null;
    this.onend = null;
    this._busy = false;
    this._partial = null;
  }

  NativeSpeechRecognition.prototype._result = function (text, isFinal) {
    if (typeof this.onresult !== "function") return;
    var res = [{ transcript: text, confidence: 1 }];
    res.isFinal = isFinal;
    this.onresult({ resultIndex: 0, results: [res] });
  };

  NativeSpeechRecognition.prototype.start = function () {
    var self = this;
    if (self._busy) return;
    self._busy = true;
    SR.requestPermissions().then(function (perm) {
      if (!perm || perm.speechRecognition !== "granted") {
        throw { error: "not-allowed", message: "Mic permission denied" };
      }
      if (typeof self.onstart === "function") self.onstart({});
      if (self.interimResults) {
        return SR.addListener("partialResults", function (d) {
          if (d && d.matches && d.matches[0]) self._result(d.matches[0], false);
        }).then(function (h) { self._partial = h; });
      }
    }).then(function () {
      return SR.start({
        language: self.lang,
        maxResults: 1,
        partialResults: self.interimResults,
        popup: false
      });
    }).then(function (res) {
      if (res && res.matches && res.matches[0]) self._result(res.matches[0], true);
    }).catch(function (e) {
      if (typeof self.onerror === "function") {
        self.onerror({ error: (e && e.error) || "network", message: String((e && e.message) || e) });
      }
    }).then(function () {
      self._busy = false;
      if (self._partial) { self._partial.remove(); self._partial = null; }
      if (typeof self.onend === "function") self.onend({});
    });
  };

  NativeSpeechRecognition.prototype.stop = function () {
    SR.stop().catch(function () {});
  };
  NativeSpeechRecognition.prototype.abort = NativeSpeechRecognition.prototype.stop;

  Object.defineProperty(window, "SpeechRecognition", { value: NativeSpeechRecognition, configurable: true, writable: true });
  Object.defineProperty(window, "webkitSpeechRecognition", { value: NativeSpeechRecognition, configurable: true, writable: true });

  // ---- Speaker: native text to speech ----
  if (TTS) {
    var speaking = false;
    var synth = {
      get speaking() { return speaking; },
      pending: false,
      paused: false,
      speak: function (u) {
        speaking = true;
        if (typeof u.onstart === "function") u.onstart({});
        TTS.speak({
          text: u.text || "",
          lang: u.lang || "en-US",
          rate: u.rate || 1,
          pitch: u.pitch || 1,
          volume: u.volume == null ? 1 : u.volume,
          category: "ambient"
        }).then(function () {
          speaking = false;
          if (typeof u.onend === "function") u.onend({});
        }).catch(function (e) {
          speaking = false;
          if (typeof u.onerror === "function") u.onerror({ error: String(e) });
        });
      },
      cancel: function () { speaking = false; TTS.stop().catch(function () {}); },
      pause: function () {},
      resume: function () {},
      getVoices: function () { return []; },
      addEventListener: function () {},
      removeEventListener: function () {},
      onvoiceschanged: null
    };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
    if (!window.SpeechSynthesisUtterance) {
      window.SpeechSynthesisUtterance = function (text) {
        this.text = text; this.lang = "en-US"; this.rate = 1; this.pitch = 1; this.volume = 1;
      };
    }
  }
})();
