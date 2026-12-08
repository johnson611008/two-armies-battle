/**
 * 《兩軍交戰》核心互動遊戲邏輯
 * - 支援：單人 VS AI 陪練模式（優先）＆ 雙人同機熱座模式（附防偷看換手遮罩）
 * - 支援：紅綠雙軍獨立題庫難度、雙方各自擲骰 D 部隊、啞彈重複挑戰、分數未約分提醒
 */

(function () {
  'use strict';

  const Q = window.BattleQuestions;
  const TROOP_BLUEPRINT = [
    { label: 'D', isDice: true, power: 0 },
    { label: '4', isDice: false, power: 4 },
    { label: '3', isDice: false, power: 3 },
    { label: '3', isDice: false, power: 3 },
    { label: '2', isDice: false, power: 2 },
    { label: '2', isDice: false, power: 2 },
    { label: '2', isDice: false, power: 2 },
    { label: '1', isDice: false, power: 1 },
    { label: '1', isDice: false, power: 1 },
    { label: '1', isDice: false, power: 1 },
    { label: '1', isDice: false, power: 1 },
    { label: '1', isDice: false, power: 1 },
    { label: '1', isDice: false, power: 1 }
  ];

  const AI_ACCURACY = {
    rookie: 0.55,
    veteran: 0.75,
    ace: 0.90
  };

  // ==================== 簡易 Web Audio 音效系統 ====================
  const SoundFX = (() => {
    let ctx = null;
    let enabled = true;

    function getCtx() {
      if (!enabled) return null;
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) ctx = new AudioCtx();
      }
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function beep(freq, duration, type, volume, delay) {
      const c = getCtx();
      if (!c) return;
      const now = c.currentTime + (delay || 0);
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume || 0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    return {
      isEnabled: () => enabled,
      toggle: () => {
        enabled = !enabled;
        return enabled;
      },
      dice: () => {
        beep(360, 0.06, 'triangle', 0.1, 0);
        beep(480, 0.06, 'triangle', 0.1, 0.08);
        beep(620, 0.1, 'triangle', 0.12, 0.16);
      },
      hit: () => {
        beep(140, 0.25, 'sawtooth', 0.18, 0);
        beep(90, 0.35, 'square', 0.15, 0.06);
        beep(520, 0.16, 'triangle', 0.1, 0.12);
      },
      miss: () => {
        beep(300, 0.12, 'sine', 0.1, 0);
        beep(220, 0.18, 'sine', 0.08, 0.09);
      },
      dud: () => {
        beep(240, 0.14, 'triangle', 0.11, 0);
        beep(170, 0.2, 'sawtooth', 0.08, 0.11);
      },
      warn: () => {
        beep(520, 0.1, 'sine', 0.1, 0);
        beep(660, 0.14, 'sine', 0.1, 0.11);
      },
      win: () => {
        [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.22, 'triangle', 0.14, i * 0.12));
      }
    };
  })();

  // ==================== 遊戲全域狀態 ====================
  let game = null;
  let timerInterval = null;
  let aiTimeout = null;
  let explosionTimeout = null;
  let highlightTimeout = null;

  // 目前作答彈窗狀態
  let modalState = {
    cellIdx: null,
    inputMode: 'int', // 'int' | 'frac'
    fracNeg: false,
    activeField: 'int', // 'int' | 'fracNum' | 'fracDen'
    hintLevel: 0
  };

  // ==================== DOM 快取 ====================
  const $ = (id) => document.getElementById(id);

  const els = {
    btnSound: $('btnSound'),
    btnRules: $('btnRules'),
    btnBackLobby: $('btnBackLobby'),

    viewLobby: $('viewLobby'),
    viewDeploy: $('viewDeploy'),
    viewBattle: $('viewBattle'),

    optModeAI: $('optModeAI'),
    optModeRoom: $('optModeRoom'),
    aiConfigBox: $('aiConfigBox'),
    humanSideGroup: $('humanSideGroup'),
    aiLevelGroup: $('aiLevelGroup'),
    inputRedName: $('inputRedName'),
    inputGreenName: $('inputGreenName'),
    selectRedTier: $('selectRedTier'),
    selectGreenTier: $('selectGreenTier'),
    selectTimer: $('selectTimer'),
    chkRandomize: $('chkRandomize'),
    chkHints: $('chkHints'),
    btnStartDeploy: $('btnStartDeploy'),

    deployBanner: $('deployBanner'),
    deploySideBadge: $('deploySideBadge'),
    deployTitle: $('deployTitle'),
    diceVisual: $('diceVisual'),
    diceValueText: $('diceValueText'),
    btnRollDice: $('btnRollDice'),
    deployProgress: $('deployProgress'),
    troopTray: $('troopTray'),
    btnAutoDeploy: $('btnAutoDeploy'),
    btnClearDeploy: $('btnClearDeploy'),
    deployTotalPower: $('deployTotalPower'),
    btnConfirmDeploy: $('btnConfirmDeploy'),
    deployBoardTitle: $('deployBoardTitle'),
    deployGrid: $('deployGrid'),

    hudRed: $('hudRed'),
    hudGreen: $('hudGreen'),
    hudRedName: $('hudRedName'),
    hudGreenName: $('hudGreenName'),
    hudRedPower: $('hudRedPower'),
    hudGreenPower: $('hudGreenPower'),
    hudRedCircles: $('hudRedCircles'),
    hudGreenCircles: $('hudGreenCircles'),
    turnBadge: $('turnBadge'),
    timerDisplay: $('timerDisplay'),
    turnSubText: $('turnSubText'),

    attackBoardTitle: $('attackBoardTitle'),
    attackBoardSub: $('attackBoardSub'),
    attackGrid: $('attackGrid'),
    defenseBoardTitle: $('defenseBoardTitle'),
    defenseGrid: $('defenseGrid'),
    statsSummaryText: $('statsSummaryText'),
    battleLogList: $('battleLogList'),

    privacyOverlay: $('privacyOverlay'),
    privacyBadge: $('privacyBadge'),
    privacyTitle: $('privacyTitle'),
    privacyDesc: $('privacyDesc'),
    btnPrivacyReady: $('btnPrivacyReady'),

    explosionOverlay: $('explosionOverlay'),
    expSparks: $('expSparks'),
    expTroopBadge: $('expTroopBadge'),
    expSidePill: $('expSidePill'),
    expTitle: $('expTitle'),
    expDesc: $('expDesc'),
    expTimerFill: $('expTimerFill'),
    btnReturnMap: $('btnReturnMap'),

    attackModal: $('attackModal'),
    modalCoord: $('modalCoord'),
    modalStars: $('modalStars'),
    modalEquation: $('modalEquation'),
    modalFeedback: $('modalFeedback'),
    modalHintBox: $('modalHintBox'),
    tabIntMode: $('tabIntMode'),
    tabFracMode: $('tabFracMode'),
    intInputWrap: $('intInputWrap'),
    fracInputWrap: $('fracInputWrap'),
    inputIntAns: $('inputIntAns'),
    btnFracSign: $('btnFracSign'),
    inputFracNum: $('inputFracNum'),
    inputFracDen: $('inputFracDen'),
    mathKeypad: $('mathKeypad'),
    btnNeedHint: $('btnNeedHint'),
    btnFireShot: $('btnFireShot'),
    btnCloseAttackModal: $('btnCloseAttackModal'),
    scratchCanvas: $('scratchCanvas'),
    btnClearScratch: $('btnClearScratch'),

    resultModal: $('resultModal'),
    resultBanner: $('resultBanner'),
    resultTitle: $('resultTitle'),
    resultReason: $('resultReason'),
    resultStatsGrid: $('resultStatsGrid'),
    tabReviewPane: $('tabReviewPane'),
    tabRevealPane: $('tabRevealPane'),
    btnPlayAgainSame: $('btnPlayAgainSame'),
    btnResultLobby: $('btnResultLobby'),

    rulesModal: $('rulesModal'),
    btnCloseRules: $('btnCloseRules')
  };

  // ==================== 工具函式 ====================
  function createArmy(side, name, isAI, attackTier, boardQuestions) {
    const troops = TROOP_BLUEPRINT.map((t, idx) => ({
      uid: idx,
      label: t.label,
      isDice: t.isDice,
      power: t.power,
      cellIdx: null,
      destroyed: false
    }));

    const cellAttacks = Array.from({ length: 25 }, () => ({
      status: 'untouched', // 'untouched' | 'dud' | 'miss' | 'hit'
      dudCount: 0
    }));

    return {
      side,
      name,
      isAI,
      attackTier,
      diceRoll: null,
      troops,
      boardQuestions,
      cellAttacks,
      stats: { shots: 0, hits: 0, misses: 0, duds: 0 },
      wrongLog: []
    };
  }

  function getRemainingPower(army) {
    return army.troops.reduce((sum, t) => sum + (t.destroyed ? 0 : t.power), 0);
  }

  function getAliveTroopCount(army) {
    return army.troops.filter((t) => !t.destroyed).length;
  }

  function getTroopAtCell(army, cellIdx) {
    return army.troops.find((t) => t.cellIdx === cellIdx) || null;
  }

  function showView(viewName) {
    els.viewLobby.classList.toggle('hidden', viewName !== 'lobby');
    els.viewDeploy.classList.toggle('hidden', viewName !== 'deploy');
    els.viewBattle.classList.toggle('hidden', viewName !== 'battle');
    els.btnBackLobby.classList.toggle('hidden', viewName === 'lobby');
  }

  function clearTimers() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
    if (aiTimeout) {
      clearTimeout(aiTimeout);
      aiTimeout = null;
    }
    if (explosionTimeout) {
      clearTimeout(explosionTimeout);
      explosionTimeout = null;
    }
    if (highlightTimeout) {
      clearTimeout(highlightTimeout);
      highlightTimeout = null;
    }
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function renderGridSkeleton(container, cellBuilder) {
    container.innerHTML = '';
    const corner = document.createElement('div');
    corner.className = 'grid-corner';
    container.appendChild(corner);

    Q.COLS.forEach((col) => {
      const ch = document.createElement('div');
      ch.className = 'grid-col-head';
      ch.textContent = col;
      container.appendChild(ch);
    });

    for (let r = 0; r < Q.ROWS.length; r++) {
      const rh = document.createElement('div');
      rh.className = 'grid-row-head';
      rh.textContent = Q.ROWS[r];
      container.appendChild(rh);

      for (let c = 0; c < Q.COLS.length; c++) {
        const idx = r * 5 + c;
        const cell = cellBuilder(idx, `${Q.COLS[c]}${Q.ROWS[r]}`);
        container.appendChild(cell);
      }
    }
  }

  // ==================== 大廳設定互動 ====================
  let lobbyPrefs = {
    mode: 'ai',
    humanSide: 'red',
    aiLevel: 'veteran'
  };

  function syncLobbyNames() {
    if (lobbyPrefs.mode === 'ai') {
      if (lobbyPrefs.humanSide === 'red') {
        if (els.inputRedName.value.includes('AI') || els.inputRedName.value.trim() === '') {
          els.inputRedName.value = '紅軍指揮官';
        }
        els.inputGreenName.value = 'AI 綠軍指揮官';
      } else {
        els.inputRedName.value = 'AI 紅軍指揮官';
        if (els.inputGreenName.value.includes('AI') || els.inputGreenName.value.trim() === '') {
          els.inputGreenName.value = '綠軍指揮官';
        }
      }
    } else {
      if (els.inputRedName.value.includes('AI')) els.inputRedName.value = '紅軍指揮官';
      if (els.inputGreenName.value.includes('AI')) els.inputGreenName.value = '綠軍指揮官';
    }
  }

  function initLobbyListeners() {
    document.querySelectorAll('input[name="gameMode"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        if (radio.disabled) return;
        lobbyPrefs.mode = radio.value;
        els.optModeAI.classList.toggle('selected', lobbyPrefs.mode === 'ai');
        els.aiConfigBox.classList.toggle('hidden', lobbyPrefs.mode !== 'ai');
        syncLobbyNames();
      });
    });

    els.humanSideGroup.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        lobbyPrefs.humanSide = btn.dataset.side;
        els.humanSideGroup.querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        syncLobbyNames();
      });
    });

    els.aiLevelGroup.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        lobbyPrefs.aiLevel = btn.dataset.ai;
        els.aiLevelGroup.querySelectorAll('.seg-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
      });
    });

    els.btnStartDeploy.addEventListener('click', startNewGame);
  }

  // ==================== 開局初始化 ====================
  function startNewGame() {
    clearTimers();
    els.resultModal.classList.add('hidden');
    els.attackModal.classList.add('hidden');
    els.privacyOverlay.classList.add('hidden');
    els.explosionOverlay.classList.add('hidden');

    const mode = lobbyPrefs.mode;
    const humanSide = lobbyPrefs.humanSide;
    const redTier = els.selectRedTier.value;
    const greenTier = els.selectGreenTier.value;
    const randomize = els.chkRandomize.checked;
    const allowHints = els.chkHints.checked;
    const timerSec = parseInt(els.selectTimer.value, 10) || 0;

    // 紅軍攻打綠軍時，解「綠軍地圖」上的題目（使用紅軍選擇的 attackTier）
    // 綠軍攻打紅軍時，解「紅軍地圖」上的題目（使用綠軍選擇的 attackTier）
    const greenBoardQuestions = Q.buildBoardQuestions(redTier, 'green', randomize);
    const redBoardQuestions = Q.buildBoardQuestions(greenTier, 'red', randomize);

    const redIsAI = mode === 'ai' && humanSide === 'green';
    const greenIsAI = mode === 'ai' && humanSide === 'red';

    const redName = (els.inputRedName.value || '紅軍').trim();
    const greenName = (els.inputGreenName.value || '綠軍').trim();

    game = {
      mode,
      humanSide,
      aiLevel: lobbyPrefs.aiLevel,
      allowHints,
      timerLimit: timerSec,
      remainingSeconds: timerSec,
      elapsedSeconds: 0,
      round: 1,
      currentTurn: 'red', // 紅軍先攻
      phase: 'deploy', // 'deploy' | 'battle' | 'ended'
      deployingSide: redIsAI ? 'green' : 'red',
      selectedTroopUid: null,
      awaitingHandoff: false,
      pausedForPrivacy: false,
      pausedForExplosion: false,
      lastHitHighlight: null,
      logs: [],
      armies: {
        red: createArmy('red', redName, redIsAI, redTier, redBoardQuestions),
        green: createArmy('green', greenName, greenIsAI, greenTier, greenBoardQuestions)
      }
    };

    // 若其中一方是 AI，先讓 AI 自動擲骰＋隨機部署
    if (game.armies.red.isAI) autoDeployArmy(game.armies.red);
    if (game.armies.green.isAI) autoDeployArmy(game.armies.green);

    enterDeployPhase(game.deployingSide);
  }

  function autoDeployArmy(army) {
    const roll = Math.floor(Math.random() * 6) + 1;
    army.diceRoll = roll;
    army.troops[0].power = roll;
    const indices = Array.from({ length: 25 }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    army.troops.forEach((t, idx) => {
      t.cellIdx = indices[idx];
    });
  }

  // ==================== 部署階段 ====================
  function enterDeployPhase(side) {
    game.phase = 'deploy';
    game.deployingSide = side;
    game.selectedTroopUid = null;
    showView('deploy');

    const army = game.armies[side];
    const isRed = side === 'red';
    els.deployBanner.className = `deploy-header ${isRed ? 'red-theme' : 'green-theme'}`;
    els.deploySideBadge.textContent = isRed ? '🔴 紅軍秘密部署' : '🟢 綠軍秘密部署';
    els.deployTitle.textContent = `${army.name}：配置你的 13 支部隊`;
    els.deployBoardTitle.textContent = `${isRed ? '🔴 紅軍' : '🟢 綠軍'}部隊部署圖（僅自己可見）`;

    renderDeployUI();
  }

  function renderDeployUI() {
    const army = game.armies[game.deployingSide];

    // 骰子顯示
    if (army.diceRoll === null) {
      els.diceVisual.textContent = '🎲';
      els.diceValueText.textContent = '尚未擲骰';
      els.btnRollDice.disabled = false;
    } else {
      els.diceVisual.textContent = army.diceRoll;
      els.diceValueText.textContent = `${army.diceRoll} 萬兵力`;
      els.btnRollDice.disabled = true;
    }

    // 挑選第一個尚未放置的部隊（若原本選中的已放置）
    const placedCount = army.troops.filter((t) => t.cellIdx !== null).length;
    if (
      game.selectedTroopUid === null ||
      army.troops[game.selectedTroopUid].cellIdx !== null
    ) {
      const firstFree = army.troops.find((t) => t.cellIdx === null);
      game.selectedTroopUid = firstFree ? firstFree.uid : null;
    }

    els.deployProgress.textContent = `已放置 ${placedCount} / 13`;
    els.deployTotalPower.textContent = army.diceRoll !== null ? `${22 + army.diceRoll}` : '22 + D';

    // 部隊圓盤
    els.troopTray.innerHTML = '';
    army.troops.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'troop-token';
      if (t.isDice) btn.classList.add('is-dice');
      if (t.cellIdx !== null) btn.classList.add('placed');
      if (t.uid === game.selectedTroopUid && t.cellIdx === null) btn.classList.add('selected');

      btn.innerHTML = t.isDice
        ? `D<small>${army.diceRoll ? army.diceRoll + '萬' : '?'}</small>`
        : `${t.label}<small>${t.power}萬</small>`;

      btn.disabled = t.cellIdx !== null;
      btn.addEventListener('click', () => {
        game.selectedTroopUid = t.uid;
        renderDeployUI();
      });
      els.troopTray.appendChild(btn);
    });

    // 部署地圖 5x5
    renderGridSkeleton(els.deployGrid, (idx, coord) => {
      const cell = document.createElement('div');
      cell.className = 'grid-cell';
      const troop = getTroopAtCell(army, idx);

      const coordEl = document.createElement('span');
      coordEl.className = 'cell-coord';
      coordEl.textContent = coord;
      cell.appendChild(coordEl);

      if (troop) {
        cell.classList.add('cell-has-troop');
        const circle = document.createElement('div');
        circle.className = `board-troop-circle ${troop.isDice ? 'is-dice' : ''}`;
        circle.textContent = troop.isDice
          ? (army.diceRoll ? `D(${army.diceRoll})` : 'D')
          : troop.label;
        cell.appendChild(circle);
      } else {
        const emptyHint = document.createElement('span');
        emptyHint.style.cssText = 'font-size:0.75rem;color:#94a3b8;margin-top:8px;';
        emptyHint.textContent = '空地';
        cell.appendChild(emptyHint);
      }

      cell.addEventListener('click', () => handleDeployCellClick(idx));
      return cell;
    });

    els.btnConfirmDeploy.disabled = !(army.diceRoll !== null && placedCount === 13);
  }

  function handleDeployCellClick(cellIdx) {
    const army = game.armies[game.deployingSide];
    const existing = getTroopAtCell(army, cellIdx);

    if (existing) {
      // 點擊已放置部隊 -> 收回托盤並選中該部隊
      existing.cellIdx = null;
      game.selectedTroopUid = existing.uid;
      renderDeployUI();
      return;
    }

    if (army.diceRoll === null) {
      // 貼心自動引導先擲骰
      rollDiceForDeploy();
      return;
    }

    if (game.selectedTroopUid !== null) {
      const troop = army.troops[game.selectedTroopUid];
      if (troop && troop.cellIdx === null) {
        troop.cellIdx = cellIdx;
        renderDeployUI();
      }
    }
  }

  function rollDiceForDeploy() {
    const army = game.armies[game.deployingSide];
    if (army.diceRoll !== null) return;

    els.btnRollDice.disabled = true;
    els.diceVisual.classList.add('rolling');
    SoundFX.dice();

    let ticks = 0;
    const anim = setInterval(() => {
      ticks++;
      els.diceVisual.textContent = Math.floor(Math.random() * 6) + 1;
      if (ticks >= 8) {
        clearInterval(anim);
        els.diceVisual.classList.remove('rolling');
        const finalRoll = Math.floor(Math.random() * 6) + 1;
        army.diceRoll = finalRoll;
        army.troops[0].power = finalRoll;
        renderDeployUI();
      }
    }, 60);
  }

  function initDeployListeners() {
    els.btnRollDice.addEventListener('click', rollDiceForDeploy);

    els.btnAutoDeploy.addEventListener('click', () => {
      const army = game.armies[game.deployingSide];
      if (army.diceRoll === null) {
        const roll = Math.floor(Math.random() * 6) + 1;
        army.diceRoll = roll;
        army.troops[0].power = roll;
      }
      const indices = Array.from({ length: 25 }, (_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      army.troops.forEach((t, idx) => {
        t.cellIdx = indices[idx];
      });
      SoundFX.dice();
      renderDeployUI();
    });

    els.btnClearDeploy.addEventListener('click', () => {
      const army = game.armies[game.deployingSide];
      army.troops.forEach((t) => {
        t.cellIdx = null;
      });
      renderDeployUI();
    });

    els.btnConfirmDeploy.addEventListener('click', () => {
      if (game.mode === 'pvp' && game.deployingSide === 'red') {
        showPrivacyHandoff(
          '機密交接｜部隊部署',
          `請交給「${game.armies.green.name}」進行秘密部署`,
          '紅軍陣地已鎖定！確認紅軍沒有看螢幕後，點擊下方按鈕開始部署綠軍部隊。',
          () => enterDeployPhase('green')
        );
      } else if (game.mode === 'pvp' && game.deployingSide === 'green') {
        showPrivacyHandoff(
          '開戰前交接',
          `雙方部署完成！請交給「${game.armies.red.name}」發動第 1 波空襲`,
          '綠軍陣地已鎖定！確認綠軍沒有看螢幕後，點擊接手正式開戰。',
          () => startBattlePhase()
        );
      } else {
        // AI 模式直接開戰
        startBattlePhase();
      }
    });
  }

  // ==================== 換手遮罩（PVP 熱座防偷看） ====================
  let privacyCallback = null;

  function showPrivacyHandoff(badge, title, desc, onReady) {
    game.pausedForPrivacy = true;
    els.privacyBadge.textContent = badge;
    els.privacyTitle.textContent = title;
    els.privacyDesc.textContent = desc;
    privacyCallback = onReady;
    els.privacyOverlay.classList.remove('hidden');
  }

  els.btnPrivacyReady.addEventListener('click', () => {
    els.privacyOverlay.classList.add('hidden');
    game.pausedForPrivacy = false;
    if (typeof privacyCallback === 'function') {
      const cb = privacyCallback;
      privacyCallback = null;
      cb();
    }
  });

  // ==================== 交戰主階段 ====================
  function startBattlePhase() {
    game.phase = 'battle';
    game.currentTurn = 'red';
    game.round = 1;
    game.awaitingHandoff = false;
    showView('battle');

    addBattleLog('⚔️ 雙軍部隊部署完畢，正式進入空襲交戰！由 🔴 紅軍發動先攻。', 'neutral');
    startBattleTimer();
    renderBattleUI();

    if (game.armies[game.currentTurn].isAI) {
      scheduleAITurn();
    }
  }

  function startBattleTimer() {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (!game || game.phase !== 'battle' || game.pausedForPrivacy || game.pausedForExplosion) return;
      game.elapsedSeconds++;
      if (game.timerLimit > 0) {
        game.remainingSeconds = Math.max(0, game.remainingSeconds - 1);
        updateTimerText();
        if (game.remainingSeconds <= 0) {
          endGameByTimeout();
        }
      } else {
        updateTimerText();
      }
    }, 1000);
  }

  function updateTimerText() {
    if (!game) return;
    if (game.timerLimit > 0) {
      els.timerDisplay.textContent = `⏱️ 剩餘 ${formatTime(game.remainingSeconds)}・第 ${game.round} 回合`;
    } else {
      els.timerDisplay.textContent = `無時限・第 ${game.round} 回合`;
    }
  }

  function getActiveViewerSide() {
    // AI 模式永遠呈現人類視角；PVP 模式呈現當前操控者視角
    if (game.mode === 'ai') return game.humanSide;
    return game.currentTurn;
  }

  function renderBattleUI() {
    if (!game) return;
    const red = game.armies.red;
    const green = game.armies.green;
    const viewerSide = getActiveViewerSide();
    const opponentSide = viewerSide === 'red' ? 'green' : 'red';
    const viewer = game.armies[viewerSide];
    const opponent = game.armies[opponentSide];

    // 1. 雙方 HUD 與 13 個兵力圓圈
    els.hudRedName.textContent = red.name;
    els.hudGreenName.textContent = green.name;
    els.hudRedPower.textContent = getRemainingPower(red);
    els.hudGreenPower.textContent = getRemainingPower(green);

    els.hudRed.classList.toggle('active-turn', game.currentTurn === 'red');
    els.hudGreen.classList.toggle('active-turn', game.currentTurn === 'green');

    renderHudCircles(els.hudRedCircles, red);
    renderHudCircles(els.hudGreenCircles, green);

    // 2. 中央回合狀態
    const curArmy = game.armies[game.currentTurn];
    const isRedTurn = game.currentTurn === 'red';
    els.turnBadge.textContent = `${isRedTurn ? '🔴' : '🟢'} ${curArmy.name} 回合`;
    updateTimerText();

    if (game.phase === 'ended') {
      els.turnSubText.textContent = '戰役已結束';
    } else if (curArmy.isAI) {
      els.turnSubText.textContent = '🤖 AI 指揮官正在瞄準與演算方程式中…';
    } else if (game.awaitingHandoff) {
      els.turnSubText.textContent = '請檢視本回合戰果，點擊下方按鈕交棒給對手';
    } else {
      els.turnSubText.textContent = '點擊左側「攻擊計畫圖」任一格解題發射空襲';
    }

    // 3. 攻擊計畫圖（顯示敵軍地圖上的題目與我方攻打成果）
    const canHumanClick =
      game.phase === 'battle' &&
      !curArmy.isAI &&
      !game.awaitingHandoff &&
      game.currentTurn === viewerSide;

    els.attackBoardTitle.textContent = `🎯 攻打【${opponent.name}】攻擊計畫圖`;
    els.attackBoardSub.textContent = game.awaitingHandoff
      ? '本回合已開火完畢，請點擊下方按鈕交棒給下一位指揮官！'
      : '點選格子解開一元一次方程式開火（💣 啞彈格可重複挑戰）';

    renderGridSkeleton(els.attackGrid, (idx, coord) => {
      const q = opponent.boardQuestions[idx];
      const atk = opponent.cellAttacks[idx];
      const cell = document.createElement('div');
      cell.className = 'grid-cell';

      const coordEl = document.createElement('span');
      coordEl.className = 'cell-coord';
      coordEl.textContent = coord;
      cell.appendChild(coordEl);

      const starEl = document.createElement('span');
      starEl.className = 'cell-stars';
      starEl.textContent = '⭐'.repeat(q.stars);
      cell.appendChild(starEl);

      if (atk.status === 'hit') {
        const hitTroop = getTroopAtCell(opponent, idx);
        cell.classList.add('cell-hit');
        if (
          game.lastHitHighlight &&
          game.lastHitHighlight.side === opponent.side &&
          game.lastHitHighlight.cellIdx === idx
        ) {
          cell.classList.add('cell-just-hit');
        }
        const eq = document.createElement('div');
        eq.className = 'cell-eq';
        eq.style.opacity = '0.45';
        eq.innerHTML = q.displayHtml;
        cell.appendChild(eq);

        const badge = document.createElement('span');
        badge.className = 'cell-status-badge badge-hit';
        badge.textContent = `💥 擊毀 ${hitTroop ? hitTroop.power : ''}萬`;
        cell.appendChild(badge);
      } else if (atk.status === 'miss') {
        cell.classList.add('cell-miss');
        const eq = document.createElement('div');
        eq.className = 'cell-eq';
        eq.style.opacity = '0.4';
        eq.innerHTML = q.displayHtml;
        cell.appendChild(eq);

        const badge = document.createElement('span');
        badge.className = 'cell-status-badge badge-miss';
        badge.textContent = '✕ 空地';
        cell.appendChild(badge);
      } else {
        // untouched or dud (both clickable!)
        if (atk.status === 'dud') {
          cell.classList.add('cell-dud');
        }
        const eq = document.createElement('div');
        eq.className = 'cell-eq';
        eq.innerHTML = q.displayHtml;
        cell.appendChild(eq);

        if (atk.status === 'dud') {
          const badge = document.createElement('span');
          badge.className = 'cell-status-badge badge-dud';
          badge.textContent = `💣 啞彈×${atk.dudCount}`;
          cell.appendChild(badge);
        }

        if (canHumanClick) {
          cell.classList.add('clickable');
          cell.addEventListener('click', () => openAttackModal(idx));
        }
      }

      return cell;
    });

    // 若是 PVP 剛開火完等待交棒，在攻擊面板下方插一顆醒目的交棒按鈕
    let handoffBar = document.getElementById('pvpHandoffBar');
    if (game.mode === 'pvp' && game.awaitingHandoff && game.phase === 'battle') {
      if (!handoffBar) {
        handoffBar = document.createElement('div');
        handoffBar.id = 'pvpHandoffBar';
        handoffBar.style.cssText = 'margin-top:12px;text-align:center;';
        els.attackGrid.parentElement.appendChild(handoffBar);
      }
      const nextSide = game.currentTurn === 'red' ? 'green' : 'red';
      const nextArmy = game.armies[nextSide];
      handoffBar.innerHTML = `<button type="button" class="btn-primary btn-lg">👉 確認本回合戰果，換【${nextSide === 'red' ? '🔴' : '🟢'} ${nextArmy.name}】接手</button>`;
      handoffBar.querySelector('button').addEventListener('click', () => {
        handoffBar.remove();
        advanceTurnAfterPVP();
      });
    } else if (handoffBar) {
      handoffBar.remove();
    }

    // 4. 我方部隊部署圖（顯示我方部隊與敵軍轟炸狀況）
    els.defenseBoardTitle.textContent = `🛡️ 我方陣地（${viewer.name}）`;
    renderGridSkeleton(els.defenseGrid, (idx, coord) => {
      const cell = document.createElement('div');
      cell.className = 'grid-cell';
      const troop = getTroopAtCell(viewer, idx);
      const atk = viewer.cellAttacks[idx];

      const coordEl = document.createElement('span');
      coordEl.className = 'cell-coord';
      coordEl.textContent = coord;
      cell.appendChild(coordEl);

      if (troop) {
        cell.classList.add(troop.destroyed ? 'cell-troop-destroyed' : 'cell-has-troop');
        const circle = document.createElement('div');
        circle.className = `board-troop-circle ${troop.isDice ? 'is-dice' : ''} ${troop.destroyed ? 'destroyed' : ''}`;
        circle.textContent = troop.isDice ? `D(${troop.power})` : troop.label;
        cell.appendChild(circle);
      }

      if (atk.status === 'hit') {
        if (
          game.lastHitHighlight &&
          game.lastHitHighlight.side === viewer.side &&
          game.lastHitHighlight.cellIdx === idx
        ) {
          cell.classList.add('cell-just-hit');
        }
        const badge = document.createElement('span');
        badge.className = 'cell-status-badge badge-hit';
        badge.textContent = '💥 遭擊毀';
        cell.appendChild(badge);
      } else if (atk.status === 'miss') {
        const badge = document.createElement('span');
        badge.className = 'cell-status-badge badge-miss';
        badge.textContent = '敵擊✕';
        cell.appendChild(badge);
      } else if (atk.status === 'dud') {
        if (!troop) cell.classList.add('cell-dud');
        const badge = document.createElement('span');
        badge.className = 'cell-status-badge badge-dud';
        badge.textContent = '💣 敵啞彈';
        cell.appendChild(badge);
      } else if (!troop) {
        const empty = document.createElement('span');
        empty.style.cssText = 'font-size:0.72rem;color:#94a3b8;margin-top:8px;';
        empty.textContent = '空地';
        cell.appendChild(empty);
      }

      return cell;
    });

    // 5. 戰績摘要與戰情快報
    els.statsSummaryText.textContent =
      `🔴 ${red.name}：命中 ${red.stats.hits} / 空地 ${red.stats.misses} / 啞彈 ${red.stats.duds}` +
      ` ｜ 🟢 ${green.name}：命中 ${green.stats.hits} / 空地 ${green.stats.misses} / 啞彈 ${green.stats.duds}`;

    renderBattleLogs();
  }

  function renderHudCircles(container, army) {
    container.innerHTML = '';
    army.troops.forEach((t) => {
      const c = document.createElement('span');
      c.className = `hud-circle ${t.isDice ? 'is-dice' : ''} ${t.destroyed ? 'blackened' : ''}`;
      c.textContent = t.isDice ? (army.diceRoll || 'D') : t.label;
      c.title = t.isDice ? `王牌 D 部隊（${t.power} 萬）` : `${t.power} 萬兵力部隊`;
      container.appendChild(c);
    });
  }

  function addBattleLog(text, tone, extraClass) {
    game.logs.unshift({ text, tone, extraClass: extraClass || '' });
    renderBattleLogs();
  }

  function renderBattleLogs() {
    els.battleLogList.innerHTML = '';
    game.logs.slice(0, 30).forEach((entry) => {
      const li = document.createElement('li');
      if (entry.tone === 'red') li.classList.add('log-red');
      if (entry.tone === 'green') li.classList.add('log-green');
      if (entry.extraClass) li.classList.add(entry.extraClass);
      li.textContent = entry.text;
      els.battleLogList.appendChild(li);
    });
  }

  // ==================== 作答彈窗與專用數學鍵盤 ====================
  function openAttackModal(cellIdx) {
    const attackerSide = game.currentTurn;
    const defenderSide = attackerSide === 'red' ? 'green' : 'red';
    const q = game.armies[defenderSide].boardQuestions[cellIdx];

    modalState = {
      cellIdx,
      inputMode: 'int',
      fracNeg: false,
      activeField: 'int',
      hintLevel: 0
    };

    els.modalCoord.textContent = `目標座標：${q.coord}`;
    els.modalStars.textContent = q.stars === 1 ? '⭐ 基礎整數' : q.stars === 2 ? '⭐⭐ 進階移項' : '⭐⭐⭐ 魔王分數';
    els.modalEquation.innerHTML = q.displayHtml;

    els.modalFeedback.classList.add('hidden');
    els.modalHintBox.classList.add('hidden');
    els.modalHintBox.innerHTML = '';

    els.inputIntAns.value = '';
    els.inputFracNum.value = '';
    els.inputFracDen.value = '';
    setFracSign(false);
    setModalInputMode('int');

    els.btnNeedHint.classList.toggle('hidden', !game.allowHints);
    els.btnNeedHint.disabled = false;
    els.btnNeedHint.textContent = '💡 解題提示 (0/2)';

    clearScratchCanvas();
    els.attackModal.classList.remove('hidden');
    setTimeout(() => els.inputIntAns.focus(), 40);
  }

  function setModalInputMode(mode) {
    modalState.inputMode = mode;
    els.tabIntMode.classList.toggle('active', mode === 'int');
    els.tabFracMode.classList.toggle('active', mode === 'frac');
    els.intInputWrap.classList.toggle('hidden', mode !== 'int');
    els.fracInputWrap.classList.toggle('hidden', mode !== 'frac');
    modalState.activeField = mode === 'int' ? 'int' : 'fracNum';
    highlightActiveField();
    if (mode === 'int') els.inputIntAns.focus();
    else els.inputFracNum.focus();
  }

  function highlightActiveField() {
    els.inputIntAns.classList.toggle('active-field', modalState.activeField === 'int');
    els.inputFracNum.classList.toggle('active-field', modalState.activeField === 'fracNum');
    els.inputFracDen.classList.toggle('active-field', modalState.activeField === 'fracDen');
  }

  function setFracSign(isNeg) {
    modalState.fracNeg = isNeg;
    els.btnFracSign.textContent = isNeg ? '−' : '+';
    els.btnFracSign.classList.toggle('is-neg', isNeg);
  }

  function getActiveInputEl() {
    if (modalState.inputMode === 'int') return els.inputIntAns;
    return modalState.activeField === 'fracDen' ? els.inputFracDen : els.inputFracNum;
  }

  function showModalFeedback(msg, kind) {
    els.modalFeedback.textContent = msg;
    els.modalFeedback.className = `modal-feedback ${kind}`;
    els.modalFeedback.classList.remove('hidden');
  }

  function getModalRawAnswerString() {
    if (modalState.inputMode === 'int') {
      return els.inputIntAns.value.trim();
    }
    const n = els.inputFracNum.value.trim();
    const d = els.inputFracDen.value.trim();
    if (!n && !d) return '';
    if (!n || !d) return `${n}/${d}`;
    const prefix = modalState.fracNeg ? '-' : '';
    return `${prefix}${n}/${d}`;
  }

  function fireShot() {
    const attackerSide = game.currentTurn;
    const defenderSide = attackerSide === 'red' ? 'green' : 'red';
    const attacker = game.armies[attackerSide];
    const defender = game.armies[defenderSide];
    const q = defender.boardQuestions[modalState.cellIdx];

    const raw = getModalRawAnswerString();
    const res = Q.evaluateAnswer(q, raw);

    if (res.status === 'invalid') {
      SoundFX.warn();
      showModalFeedback(res.message, 'error');
      return;
    }

    if (res.status === 'unsimplified') {
      SoundFX.warn();
      showModalFeedback(res.message, 'warn');
      return;
    }

    // 正式擊發！關閉彈窗
    els.attackModal.classList.add('hidden');
    resolveAttack(attacker, defender, modalState.cellIdx, res.status === 'correct', raw);
  }

  function resolveAttack(attacker, defender, cellIdx, isCorrect, rawAnswerText) {
    const q = defender.boardQuestions[cellIdx];
    const atkState = defender.cellAttacks[cellIdx];
    const sideIcon = attacker.side === 'red' ? '🔴' : '🟢';

    attacker.stats.shots++;

    if (!isCorrect) {
      // 啞彈：不揭露該格有無部隊
      attacker.stats.duds++;
      atkState.status = 'dud';
      atkState.dudCount++;

      // 記錄到該方的啞彈錯題復盤（避免同一格同輸入重複洗版）
      attacker.wrongLog.push({
        coord: q.coord,
        plainText: q.plainText,
        displayHtml: q.displayHtml,
        correctText: Q.formatAnswerText(q.num, q.den),
        correctHtml: Q.formatAnswerHtml(q.num, q.den),
        userAnswer: rawAnswerText,
        steps: q.steps
      });

      SoundFX.dud();
      addBattleLog(
        `第 ${game.round} 回合｜${sideIcon} ${attacker.name} 空襲 ${q.coord}（${q.plainText}）作答 x = ${rawAnswerText} → 💣 啞彈未爆！（不揭露軍情）`,
        attacker.side,
        'log-dud'
      );
    } else {
      // 答對！揭露結果
      const troop = getTroopAtCell(defender, cellIdx);
      if (troop && !troop.destroyed) {
        troop.destroyed = true;
        atkState.status = 'hit';
        attacker.stats.hits++;
        SoundFX.hit();
        addBattleLog(
          `第 ${game.round} 回合｜${sideIcon} ${attacker.name} 精準解出 ${q.coord}（${Q.formatAnswerText(q.num, q.den)}）→ 💥 命中敵軍【${troop.isDice ? '王牌 D' : troop.label}部隊・${troop.power} 萬兵力】！`,
          attacker.side,
          'log-hit'
        );

        // 先播放爆炸動畫，再回到陣地圖顯示戰損與接續流程
        game.lastHitHighlight = { side: defender.side, cellIdx };
        showExplosionSequence(attacker, defender, q.coord, troop, () => {
          if (!game) return;
          renderBattleUI();

          if (highlightTimeout) clearTimeout(highlightTimeout);
          highlightTimeout = setTimeout(() => {
            if (game && game.phase === 'battle' && !game.pausedForPrivacy) {
              game.lastHitHighlight = null;
              renderBattleUI();
            }
          }, 2100);

          if (getAliveTroopCount(defender) === 0) {
            endGameByElimination(attacker);
            return;
          }

          if (game.mode === 'pvp') {
            game.awaitingHandoff = true;
            renderBattleUI();
          } else {
            switchTurn();
          }
        });
        return;
      } else {
        atkState.status = 'miss';
        attacker.stats.misses++;
        SoundFX.miss();
        addBattleLog(
          `第 ${game.round} 回合｜${sideIcon} ${attacker.name} 解對 ${q.coord}（${Q.formatAnswerText(q.num, q.den)}）→ ✕ 該格為空地。`,
          attacker.side
        );
      }
    }

    // 切換下一回合（未擊毀部隊時直接切換）
    if (game.mode === 'pvp') {
      game.awaitingHandoff = true;
      renderBattleUI();
    } else {
      switchTurn();
    }
  }

  let explosionDoneCallback = null;

  function showExplosionSequence(attacker, defender, coord, troop, onDone) {
    game.pausedForExplosion = true;
    explosionDoneCallback = onDone;

    // 判斷是否為「我方部隊遭敵方擊毀」或「我方成功擊毀敵軍」
    const viewerSide = getActiveViewerSide();
    const isOurTroopHit = defender.side === viewerSide;

    els.explosionOverlay.classList.toggle('enemy-hit', !isOurTroopHit);
    els.expTroopBadge.textContent = troop.isDice ? `D(${troop.power})` : troop.label;
    els.expSidePill.textContent = isOurTroopHit ? '🚨 我方陣地警報' : '🎯 精準空襲命中';
    els.expTitle.textContent = isOurTroopHit
      ? `我方 ${coord} 陣地遭擊毀！`
      : `敵軍 ${coord} 陣地遭擊毀！`;

    const troopName = troop.isDice ? '王牌 D 部隊' : `${troop.label} 萬兵力部隊`;
    els.expDesc.textContent = isOurTroopHit
      ? `${attacker.name} 轟炸命中｜我方損失【${troopName}（${troop.power} 萬兵力）】`
      : `${attacker.name} 轟炸命中｜成功消滅【${troopName}（${troop.power} 萬兵力）】`;

    // 產生 12 顆飛散火花
    els.expSparks.innerHTML = '';
    for (let i = 0; i < 12; i++) {
      const sp = document.createElement('span');
      sp.className = 'exp-spark';
      const angle = (Math.PI * 2 * i) / 12 + (Math.random() * 0.25 - 0.12);
      const dist = 75 + Math.random() * 65;
      sp.style.setProperty('--dx', `${Math.round(Math.cos(angle) * dist)}px`);
      sp.style.setProperty('--dy', `${Math.round(Math.sin(angle) * dist)}px`);
      sp.style.background = i % 2 === 0 ? '#fde047' : '#fb923c';
      els.expSparks.appendChild(sp);
    }

    // 重新觸發進度條動畫與頁面震動動畫
    els.expTimerFill.classList.remove('running');
    void els.expTimerFill.offsetWidth;
    els.expTimerFill.classList.add('running');

    els.explosionOverlay.classList.remove('hidden');

    if (explosionTimeout) clearTimeout(explosionTimeout);
    explosionTimeout = setTimeout(finishExplosionSequence, 1900);
  }

  function finishExplosionSequence() {
    if (explosionTimeout) {
      clearTimeout(explosionTimeout);
      explosionTimeout = null;
    }
    els.explosionOverlay.classList.add('hidden');
    if (game) game.pausedForExplosion = false;
    if (typeof explosionDoneCallback === 'function') {
      const cb = explosionDoneCallback;
      explosionDoneCallback = null;
      cb();
    }
  }

  function advanceTurnAfterPVP() {
    game.awaitingHandoff = false;
    const nextSide = game.currentTurn === 'red' ? 'green' : 'red';
    if (nextSide === 'red') game.round++;
    game.currentTurn = nextSide;

    const nextArmy = game.armies[nextSide];
    showPrivacyHandoff(
      `第 ${game.round} 回合交接`,
      `請交給「${nextSide === 'red' ? '🔴' : '🟢'} ${nextArmy.name}」操作`,
      '確認對方沒有看螢幕後，點擊下方按鈕檢視我方陣地並發動空襲。',
      () => renderBattleUI()
    );
  }

  function switchTurn() {
    const nextSide = game.currentTurn === 'red' ? 'green' : 'red';
    if (nextSide === 'red') game.round++;
    game.currentTurn = nextSide;
    renderBattleUI();

    if (game.phase === 'battle' && game.armies[nextSide].isAI) {
      scheduleAITurn();
    }
  }

  // ==================== AI 指揮官自動回合 ====================
  function scheduleAITurn() {
    if (aiTimeout) clearTimeout(aiTimeout);
    aiTimeout = setTimeout(executeAITurn, 1100);
  }

  function executeAITurn() {
    if (!game || game.phase !== 'battle') return;
    const aiArmy = game.armies[game.currentTurn];
    const humanArmy = game.armies[game.currentTurn === 'red' ? 'green' : 'red'];
    if (!aiArmy.isAI) return;

    // 找出尚未確定結果的目標（untouched 優先，偶爾補射先前啞彈格）
    const untouched = [];
    const duds = [];
    for (let i = 0; i < 25; i++) {
      const st = humanArmy.cellAttacks[i].status;
      if (st === 'untouched') untouched.push(i);
      else if (st === 'dud') duds.push(i);
    }

    let pool = untouched;
    if (pool.length === 0) {
      pool = duds;
    } else if (duds.length > 0 && game.aiLevel !== 'rookie' && Math.random() < 0.25) {
      pool = duds;
    }

    if (pool.length === 0) return;

    // 新兵 AI 稍微偏好低星級題
    let targetIdx;
    if (game.aiLevel === 'rookie') {
      const easy = pool.filter((i) => humanArmy.boardQuestions[i].stars <= 2);
      const pickPool = easy.length > 0 ? easy : pool;
      targetIdx = pickPool[Math.floor(Math.random() * pickPool.length)];
    } else {
      targetIdx = pool[Math.floor(Math.random() * pool.length)];
    }

    const q = humanArmy.boardQuestions[targetIdx];
    const acc = AI_ACCURACY[game.aiLevel] || 0.75;
    const isCorrect = Math.random() < acc;
    const simulatedAnswer = isCorrect
      ? (q.den === 1 ? `${q.num}` : `${q.num}/${q.den}`)
      : `${q.num + (Math.random() < 0.5 ? 1 : -1)}`;

    resolveAttack(aiArmy, humanArmy, targetIdx, isCorrect, simulatedAnswer);
  }

  // ==================== 勝負結算與復盤室 ====================
  function endGameByElimination(winner) {
    game.phase = 'ended';
    clearTimers();
    SoundFX.win();
    showResultModal(winner, `成功擊敗敵方全部 13 支部隊！總計用時 ${formatTime(game.elapsedSeconds)}。`);
  }

  function endGameByTimeout() {
    game.phase = 'ended';
    clearTimers();
    SoundFX.win();

    const red = game.armies.red;
    const green = game.armies.green;
    const rPower = getRemainingPower(red);
    const gPower = getRemainingPower(green);

    if (rPower > gPower) {
      showResultModal(red, `時間到！紅軍剩餘兵力 ${rPower} 萬領先綠軍 ${gPower} 萬獲勝！`);
    } else if (gPower > rPower) {
      showResultModal(green, `時間到！綠軍剩餘兵力 ${gPower} 萬領先紅軍 ${rPower} 萬獲勝！`);
    } else {
      const rAlive = getAliveTroopCount(red);
      const gAlive = getAliveTroopCount(green);
      if (rAlive > gAlive) {
        showResultModal(red, `時間到！雙方同為 ${rPower} 萬兵力，紅軍剩餘部隊數（${rAlive} 支）較多獲勝！`);
      } else if (gAlive > rAlive) {
        showResultModal(green, `時間到！雙方同為 ${gPower} 萬兵力，綠軍剩餘部隊數（${gAlive} 支）較多獲勝！`);
      } else {
        showResultModal(null, `時間到！雙方剩餘兵力（${rPower} 萬）與部隊數（${rAlive} 支）完全相同，握手言和！`);
      }
    }
  }

  function showResultModal(winner, reason) {
    const red = game.armies.red;
    const green = game.armies.green;

    els.resultBanner.className = 'result-banner';
    if (winner) {
      els.resultBanner.classList.add(winner.side === 'red' ? 'win-red' : 'win-green');
      els.resultTitle.textContent = `${winner.side === 'red' ? '🔴' : '🟢'} ${winner.name} 獲勝！`;
    } else {
      els.resultTitle.textContent = '🤝 勢均力敵・平手！';
    }
    els.resultReason.textContent = reason;

    const rAcc = red.stats.shots ? Math.round(((red.stats.hits + red.stats.misses) / red.stats.shots) * 100) : 0;
    const gAcc = green.stats.shots ? Math.round(((green.stats.hits + green.stats.misses) / green.stats.shots) * 100) : 0;

    els.resultStatsGrid.innerHTML = `
      <div class="stat-box"><div class="val" style="color:var(--red)">${getRemainingPower(red)} 萬</div><div class="lbl">${red.name} 剩餘兵力</div></div>
      <div class="stat-box"><div class="val">${rAcc}%</div><div class="lbl">${red.name} 解題正確率</div></div>
      <div class="stat-box"><div class="val" style="color:var(--green)">${getRemainingPower(green)} 萬</div><div class="lbl">${green.name} 剩餘兵力</div></div>
      <div class="stat-box"><div class="val">${gAcc}%</div><div class="lbl">${green.name} 解題正確率</div></div>
    `;

    renderReviewPane();
    renderRevealPane();
    switchResultTab('review');
    els.resultModal.classList.remove('hidden');
  }

  function renderReviewPane() {
    const red = game.armies.red;
    const green = game.armies.green;
    const humanMistakes = [];

    if (!red.isAI) red.wrongLog.forEach((w) => humanMistakes.push({ army: red, item: w }));
    if (!green.isAI) green.wrongLog.forEach((w) => humanMistakes.push({ army: green, item: w }));

    if (humanMistakes.length === 0) {
      els.tabReviewPane.innerHTML = `
        <div class="review-card" style="background:#f0fdf4;border-left-color:#15803d;">
          <strong>🎉 太強了！本局無任何啞彈錯題！</strong>
          <p style="margin:6px 0 0;font-size:0.88rem;">所有發射出去的方程式全部一次算對！</p>
        </div>
      `;
      return;
    }

    els.tabReviewPane.innerHTML = humanMistakes
      .map(({ army, item }) => {
        const stepsHtml = (item.steps || []).map((s) => `<li>${s}</li>`).join('');
        return `
          <div class="review-card">
            <div class="review-top">
              <span>${army.side === 'red' ? '🔴' : '🟢'} ${army.name}・座標 ${item.coord}</span>
              <span style="color:#b91c1c;">作答：x = ${item.userAnswer}（啞彈）</span>
            </div>
            <div style="font-size:1.05rem;font-weight:700;margin-bottom:4px;">
              題目：${item.displayHtml}　｜　<span style="color:#15803d;">正解：${item.correctHtml}</span>
            </div>
            <ol class="review-steps">${stepsHtml}</ol>
          </div>
        `;
      })
      .join('');
  }

  function renderRevealPane() {
    els.tabRevealPane.innerHTML = `
      <div class="reveal-grid-pair">
        <div>
          <h4 style="margin:0 0 8px;color:var(--red);">🔴 ${game.armies.red.name} 陣地揭曉（王牌 D = ${game.armies.red.diceRoll}萬）</h4>
          <div id="revealRedGrid" class="battle-grid"></div>
        </div>
        <div>
          <h4 style="margin:0 0 8px;color:var(--green);">🟢 ${game.armies.green.name} 陣地揭曉（王牌 D = ${game.armies.green.diceRoll}萬）</h4>
          <div id="revealGreenGrid" class="battle-grid"></div>
        </div>
      </div>
    `;

    [
      { army: game.armies.red, el: $('revealRedGrid') },
      { army: game.armies.green, el: $('revealGreenGrid') }
    ].forEach(({ army, el }) => {
      renderGridSkeleton(el, (idx, coord) => {
        const cell = document.createElement('div');
        cell.className = 'grid-cell';
        cell.style.minHeight = '56px';
        const troop = getTroopAtCell(army, idx);

        const coordEl = document.createElement('span');
        coordEl.className = 'cell-coord';
        coordEl.textContent = coord;
        cell.appendChild(coordEl);

        if (troop) {
          cell.classList.add(troop.destroyed ? 'cell-troop-destroyed' : 'cell-has-troop');
          const circle = document.createElement('div');
          circle.className = `board-troop-circle ${troop.isDice ? 'is-dice' : ''} ${troop.destroyed ? 'destroyed' : ''}`;
          circle.style.cssText = 'width:30px;height:30px;font-size:0.78rem;';
          circle.textContent = troop.isDice ? `D(${troop.power})` : troop.label;
          cell.appendChild(circle);
        } else {
          const empty = document.createElement('span');
          empty.style.cssText = 'font-size:0.7rem;color:#94a3b8;';
          empty.textContent = '空';
          cell.appendChild(empty);
        }
        return cell;
      });
    });
  }

  function switchResultTab(tabName) {
    document.querySelectorAll('.res-tab').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabName);
    });
    els.tabReviewPane.classList.toggle('hidden', tabName !== 'review');
    els.tabRevealPane.classList.toggle('hidden', tabName !== 'reveal');
  }

  // ==================== 電子草稿計算紙 Canvas ====================
  let penMode = 'black';
  let isDrawing = false;

  function clearScratchCanvas() {
    const c = els.scratchCanvas;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
  }

  function initScratchPad() {
    const canvas = els.scratchCanvas;
    const ctx = canvas.getContext('2d');

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * canvas.height
      };
    }

    canvas.addEventListener('pointerdown', (e) => {
      isDrawing = true;
      canvas.setPointerCapture(e.pointerId);
      const p = getPos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!isDrawing) return;
      const p = getPos(e);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (penMode === 'erase') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = 18;
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = penMode === 'red' ? '#dc2626' : '#0f172a';
        ctx.lineWidth = 2.6;
      }
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    });

    const stopDraw = () => {
      isDrawing = false;
      ctx.beginPath();
    };
    canvas.addEventListener('pointerup', stopDraw);
    canvas.addEventListener('pointercancel', stopDraw);

    document.querySelectorAll('.pen-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        penMode = btn.dataset.pen;
        document.querySelectorAll('.pen-btn').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    els.btnClearScratch.addEventListener('click', clearScratchCanvas);
  }

  // ==================== 作答彈窗與專用鍵盤事件 ====================
  function initAttackModalListeners() {
    // iPad Safari 可能忽略 inputmode="none"，觸控裝置以唯讀欄位搭配遊戲鍵盤。
    const touchDevice = window.matchMedia("(any-pointer: coarse)").matches ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (touchDevice) {
      [els.inputIntAns, els.inputFracNum, els.inputFracDen].forEach((input) => {
        input.readOnly = true;
      });
    }
    els.tabIntMode.addEventListener('click', () => setModalInputMode('int'));
    els.tabFracMode.addEventListener('click', () => setModalInputMode('frac'));

    els.btnFracSign.addEventListener('click', () => {
      setFracSign(!modalState.fracNeg);
    });

    els.inputIntAns.addEventListener('focus', () => {
      modalState.activeField = 'int';
      highlightActiveField();
    });
    els.inputFracNum.addEventListener('focus', () => {
      modalState.activeField = 'fracNum';
      highlightActiveField();
    });
    els.inputFracDen.addEventListener('focus', () => {
      modalState.activeField = 'fracDen';
      highlightActiveField();
    });

    // 若在整數欄位按下 '/' 自動切到分數輸入，超級順手！
    els.inputIntAns.addEventListener('keydown', (e) => {
      if (e.key === '/') {
        e.preventDefault();
        switchIntToFracKeepingValue();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        fireShot();
      }
    });

    [els.inputFracNum, els.inputFracDen].forEach((inp) => {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          fireShot();
        }
      });
    });

    els.mathKeypad.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key;
        if (key === 'back') {
          const el = getActiveInputEl();
          el.value = el.value.slice(0, -1);
          el.focus();
        } else if (key === 'clear') {
          if (modalState.inputMode === 'int') {
            els.inputIntAns.value = '';
            els.inputIntAns.focus();
          } else {
            els.inputFracNum.value = '';
            els.inputFracDen.value = '';
            setFracSign(false);
            modalState.activeField = 'fracNum';
            highlightActiveField();
            els.inputFracNum.focus();
          }
        } else if (key === 'sign') {
          if (modalState.inputMode === 'int') {
            const v = els.inputIntAns.value;
            els.inputIntAns.value = v.startsWith('-') ? v.slice(1) : `-${v}`;
            els.inputIntAns.focus();
          } else {
            setFracSign(!modalState.fracNeg);
          }
        } else if (key === '/') {
          if (modalState.inputMode === 'int') {
            switchIntToFracKeepingValue();
          } else {
            modalState.activeField = 'fracDen';
            highlightActiveField();
            els.inputFracDen.focus();
          }
        } else if (key === 'switch') {
          if (modalState.inputMode === 'int') {
            switchIntToFracKeepingValue();
          } else {
            modalState.activeField = modalState.activeField === 'fracNum' ? 'fracDen' : 'fracNum';
            highlightActiveField();
            getActiveInputEl().focus();
          }
        } else {
          const el = getActiveInputEl();
          el.value += key;
          el.focus();
        }
      });
    });

    els.btnNeedHint.addEventListener('click', () => {
      const defenderSide = game.currentTurn === 'red' ? 'green' : 'red';
      const q = game.armies[defenderSide].boardQuestions[modalState.cellIdx];
      modalState.hintLevel = Math.min(2, modalState.hintLevel + 1);
      els.modalHintBox.classList.remove('hidden');

      if (modalState.hintLevel === 1) {
        els.modalHintBox.innerHTML = `<strong>💡 提示 1（移項方向）：</strong>${q.hint1}`;
      } else {
        els.modalHintBox.innerHTML = `<strong>💡 提示 1：</strong>${q.hint1}<br><strong>💡 提示 2（整理列式）：</strong>${q.hint2}`;
        els.btnNeedHint.disabled = true;
      }
      els.btnNeedHint.textContent = `💡 解題提示 (${modalState.hintLevel}/2)`;
    });

    els.btnFireShot.addEventListener('click', fireShot);
    els.btnCloseAttackModal.addEventListener('click', () => {
      els.attackModal.classList.add('hidden');
    });
  }

  function switchIntToFracKeepingValue() {
    const raw = els.inputIntAns.value.trim();
    const isNeg = raw.startsWith('-');
    const digits = raw.replace(/[^0-9]/g, '');
    setModalInputMode('frac');
    setFracSign(isNeg);
    els.inputFracNum.value = digits;
    if (digits) {
      modalState.activeField = 'fracDen';
      highlightActiveField();
      els.inputFracDen.focus();
    } else {
      modalState.activeField = 'fracNum';
      highlightActiveField();
      els.inputFracNum.focus();
    }
  }

  // ==================== 全域導覽與綁定 ====================
  function initGlobalListeners() {
    els.btnSound.addEventListener('click', () => {
      const on = SoundFX.toggle();
      els.btnSound.textContent = on ? '🔊 音效開' : '🔇 靜音';
    });

    els.btnRules.addEventListener('click', () => {
      els.rulesModal.classList.remove('hidden');
    });
    els.btnCloseRules.addEventListener('click', () => {
      els.rulesModal.classList.add('hidden');
    });

    els.btnBackLobby.addEventListener('click', () => {
      if (game && game.phase === 'battle') {
        if (!window.confirm('確定要放棄目前對戰並返回大廳嗎？')) return;
      }
      clearTimers();
      game = null;
      els.privacyOverlay.classList.add('hidden');
      els.explosionOverlay.classList.add('hidden');
      els.attackModal.classList.add('hidden');
      els.resultModal.classList.add('hidden');
      showView('lobby');
    });

    els.btnReturnMap.addEventListener('click', finishExplosionSequence);

    document.querySelectorAll('.res-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchResultTab(btn.dataset.tab));
    });

    els.btnPlayAgainSame.addEventListener('click', () => {
      startNewGame();
    });

    els.btnResultLobby.addEventListener('click', () => {
      els.resultModal.classList.add('hidden');
      clearTimers();
      game = null;
      showView('lobby');
    });
  }

  // ==================== 啟動 ====================
  initLobbyListeners();
  initDeployListeners();
  initAttackModalListeners();
  initScratchPad();
  initGlobalListeners();
  syncLobbyNames();
})();
