/**
 * 《兩軍交戰》戰場配樂管理引擎
 * 優先播放專案內的 assets/battle-bgm.m4a（『Reversal』Epic Battle Music），
 * 若音訊檔案無法載入則自動退回純 Web Audio 合成進行曲。
 */
(function (global) {
  'use strict';

  const BGM_SRC = 'assets/battle-bgm.m4a';
  const VOL_HERO = 0.36;
  const VOL_BATTLE = 0.48;

  let audio = null;
  let audioFailed = false;
  let intensity = 'hero'; // 'hero' | 'battle'
  let playing = false;
  let userMuted = false;

  // ==================== 備援合成引擎（音檔遺失時自動啟用） ====================
  const FallbackSynth = (() => {
    const NOTE = {
      A2: 110.0, Bb2: 116.54, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0,
      Bb3: 233.08, Cs4: 277.18, D4: 293.66, E4: 329.63, F4: 349.23, A4: 440.0,
      Bb4: 466.16, C5: 523.25, Cs5: 554.37, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99
    };
    const CHORDS = [
      { step: 0, bass: NOTE.D3 },
      { step: 8, bass: NOTE.Bb2 },
      { step: 16, bass: NOTE.C3 },
      { step: 24, bass: NOTE.A2 }
    ];
    const MELODY = {
      0: NOTE.D5, 3: NOTE.F5, 4: NOTE.E5, 6: NOTE.D5, 7: NOTE.A4,
      8: NOTE.Bb4, 10: NOTE.C5, 12: NOTE.D5, 14: NOTE.F5,
      16: NOTE.E5, 18: NOTE.G5, 20: NOTE.F5, 22: NOTE.E5,
      24: NOTE.Cs5, 26: NOTE.E5, 28: NOTE.A4
    };
    let ctx = null;
    let timer = null;
    let step = 0;

    function tick() {
      if (!playing || userMuted || !ctx || ctx.state === 'suspended') return;
      const now = ctx.currentTime + 0.02;
      if (step % 4 === 0) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(105, now);
        o.frequency.exponentialRampToValueAtTime(42, now + 0.22);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.25);
      }
      if (step % 2 === 0) {
        const ch = CHORDS[Math.floor(step / 8)];
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(ch.bass, now);
        g.gain.setValueAtTime(0.07, now);
        g.gain.exponentialRampToValueAtTime(0.002, now + 0.22);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.24);
      }
      if (MELODY[step]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(MELODY[step], now);
        g.gain.setValueAtTime(0.05, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.44);
      }
      step = (step + 1) % 32;
    }

    return {
      start() {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return;
        if (!ctx) ctx = new AC();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        if (timer) clearInterval(timer);
        step = 0;
        tick();
        timer = setInterval(tick, intensity === 'battle' ? 235 : 285);
      },
      stop() {
        if (timer) {
          clearInterval(timer);
          timer = null;
        }
      },
      refreshRate() {
        if (timer) {
          clearInterval(timer);
          timer = setInterval(tick, intensity === 'battle' ? 235 : 285);
        }
      },
      suspend() {
        if (ctx) ctx.suspend().catch(() => {});
      },
      resume() {
        if (ctx) ctx.resume().catch(() => {});
      }
    };
  })();

  function notifyChange() {
    global.dispatchEvent(new CustomEvent('bgmchange', {
      detail: { playing: playing && !userMuted, muted: userMuted }
    }));
  }

  function ensureAudioEl() {
    if (audio || audioFailed) return audio;
    audio = new Audio(BGM_SRC);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = intensity === 'battle' ? VOL_BATTLE : VOL_HERO;
    audio.addEventListener('error', () => {
      audioFailed = true;
      if (playing && !userMuted) {
        FallbackSynth.start();
      }
    });
    return audio;
  }

  function start(mode) {
    if (mode) intensity = mode;
    if (userMuted) return false;

    const el = ensureAudioEl();
    if (el && !audioFailed) {
      el.volume = intensity === 'battle' ? VOL_BATTLE : VOL_HERO;
      playing = true;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          notifyChange();
        }).catch(() => {
          // 瀏覽器阻擋自動播放或檔案異常時安全回復狀態
          if (el.error) {
            audioFailed = true;
            FallbackSynth.start();
          } else {
            playing = false;
          }
          notifyChange();
        });
      }
      notifyChange();
      return true;
    }

    playing = true;
    FallbackSynth.start();
    notifyChange();
    return true;
  }

  function stop() {
    playing = false;
    if (audio && !audioFailed) {
      audio.pause();
    }
    FallbackSynth.stop();
    notifyChange();
  }

  function setIntensity(mode) {
    if (intensity === mode) return;
    intensity = mode;
    if (audio && !audioFailed) {
      audio.volume = intensity === 'battle' ? VOL_BATTLE : VOL_HERO;
    } else if (playing && !userMuted) {
      FallbackSynth.refreshRate();
    }
  }

  function toggle() {
    if (playing && !userMuted) {
      userMuted = true;
      stop();
      return false;
    }
    userMuted = false;
    return start(intensity);
  }

  // 分頁退居背景時自動暫停，切回前景時自動恢復
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (audio && !audioFailed) audio.pause();
      if (audioFailed) FallbackSynth.suspend();
    } else if (playing && !userMuted) {
      if (audio && !audioFailed) {
        audio.play().catch(() => {});
      } else if (audioFailed) {
        FallbackSynth.resume();
      }
    }
  });

  function setMuted(val) {
    userMuted = !!val;
    if (userMuted) {
      stop();
    } else {
      notifyChange();
    }
  }

  global.BattleBGM = {
    start,
    stop,
    toggle,
    setIntensity,
    setMuted,
    isPlaying: () => playing && !userMuted,
    isMuted: () => userMuted
  };
})(window);
