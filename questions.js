/**
 * 《兩軍交戰》一元一次方程式題庫與動態變題引擎
 * 設計依據：
 * 1. 原著：彰化縣二林國中 蔡慶鴻老師《兩軍交戰》紅軍25題 + 綠軍25題
 * 2. 701 班成績分層（3～92 分）：提供「基礎護航版」「全班漸進混合版」「原版 PDF 經典版」
 */

(function (global) {
  'use strict';

  const COLS = ['A', 'B', 'C', 'D', 'E'];
  const ROWS = [1, 2, 3, 4, 5];

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a || 1;
  }

  function reduceFrac(n, d) {
    if (d === 0) return { num: 0, den: 1 };
    if (n === 0) return { num: 0, den: 1 };
    const sign = (n < 0) !== (d < 0) ? -1 : 1;
    const an = Math.abs(n);
    const ad = Math.abs(d);
    const g = gcd(an, ad);
    return { num: sign * (an / g), den: ad / g };
  }

  function fracHtml(num, den) {
    if (den === 1) return `${num}`;
    if (typeof num === 'string') {
      const sign = num.startsWith('-') ? '-' : '';
      const clean = sign ? num.slice(1) : num;
      return `${sign}<span class="frac"><span class="num">${clean}</span><span class="den">${den}</span></span>`;
    }
    const sign = num < 0 ? '-' : '';
    const an = Math.abs(num);
    return `${sign}<span class="frac"><span class="num">${an}</span><span class="den">${den}</span></span>`;
  }

  function formatAnswerText(num, den) {
    if (den === 1) return `x = ${num}`;
    return `x = ${num}/${den}`;
  }

  function formatAnswerHtml(num, den) {
    if (den === 1) return `x = ${num}`;
    return `x = ${fracHtml(num, den)}`;
  }

  /**
   * 建構題目物件
   * @param {Object} raw
   */
  function makeQuestion(raw) {
    const reduced = reduceFrac(raw.num, raw.den);
    return {
      id: raw.id,
      coord: raw.coord || '',
      stars: raw.stars || 2,
      displayHtml: raw.displayHtml,
      plainText: raw.plainText,
      num: reduced.num,
      den: reduced.den,
      hint1: raw.hint1,
      hint2: raw.hint2,
      steps: raw.steps || []
    };
  }

  // =========================================================================
  // 原版 PDF 經典 50 題（精準還原並逐題驗證）
  // =========================================================================

  // 紅軍部隊部署圖（綠軍進攻紅軍時作答）
  const RED_BOARD_CLASSIC = [
    // Row 1
    makeQuestion({
      id: 'R-A1', coord: 'A1', stars: 1,
      displayHtml: `${fracHtml('x', 8)} = -3`,
      plainText: 'x/8 = -3', num: -24, den: 1,
      hint1: '等號左邊是 x 除以 8，兩邊同時乘以 8 就能把分母消掉！',
      hint2: 'x = (-3) × 8',
      steps: ['兩邊同乘以 8：x = (-3) × 8', '計算得 x = -24']
    }),
    makeQuestion({
      id: 'R-B1', coord: 'B1', stars: 3,
      displayHtml: '-7x - 16 = -10x - 6',
      plainText: '-7x - 16 = -10x - 6', num: 10, den: 3,
      hint1: '把含 x 的項移到左邊（-10x 變 +10x），常數 -16 移到右邊變 +16。',
      hint2: '-7x + 10x = -6 + 16  ⇒  3x = 10',
      steps: ['移項：-7x + 10x = -6 + 16', '合併同類項：3x = 10', '兩邊同除以 3：x = 10/3']
    }),
    makeQuestion({
      id: 'R-C1', coord: 'C1', stars: 3,
      displayHtml: '14 = -3x + 4',
      plainText: '14 = -3x + 4', num: -10, den: 3,
      hint1: '把 -3x 移到左邊變 +3x，或把 +4 移到左邊變 -4。',
      hint2: '14 - 4 = -3x  ⇒  10 = -3x',
      steps: ['移項：14 - 4 = -3x', '化簡：10 = -3x', '兩邊同除以 -3：x = -10/3']
    }),
    makeQuestion({
      id: 'R-D1', coord: 'D1', stars: 2,
      displayHtml: '8x + 3 = 5x + 9',
      plainText: '8x + 3 = 5x + 9', num: 2, den: 1,
      hint1: '把 5x 移到左邊變 -5x，把 +3 移到右邊變 -3。',
      hint2: '8x - 5x = 9 - 3  ⇒  3x = 6',
      steps: ['移項：8x - 5x = 9 - 3', '化簡：3x = 6', '兩邊同除以 3：x = 2']
    }),
    makeQuestion({
      id: 'R-E1', coord: 'E1', stars: 2,
      displayHtml: '-9x + 9 = -3',
      plainText: '-9x + 9 = -3', num: 4, den: 3,
      hint1: '先把 +9 移到右邊變成 -9，注意負號計算：-3 - 9 = -12。',
      hint2: '-9x = -12（負負得正，記得約分！）',
      steps: ['移項：-9x = -3 - 9 = -12', '兩邊同除以 -9：x = 12/9', '約分得 x = 4/3']
    }),

    // Row 2
    makeQuestion({
      id: 'R-A2', coord: 'A2', stars: 2,
      displayHtml: '2x - 7 = -5x + 14',
      plainText: '2x - 7 = -5x + 14', num: 3, den: 1,
      hint1: '把右邊的 -5x 移到左邊變 +5x，左邊的 -7 移到右邊變 +7。',
      hint2: '2x + 5x = 14 + 7  ⇒  7x = 21',
      steps: ['移項：2x + 5x = 14 + 7', '化簡：7x = 21', '兩邊同除以 7：x = 3']
    }),
    makeQuestion({
      id: 'R-B2', coord: 'B2', stars: 2,
      displayHtml: '8 = 3x + 1',
      plainText: '8 = 3x + 1', num: 7, den: 3,
      hint1: '把右邊的 +1 移到左邊變成 -1。',
      hint2: '8 - 1 = 3x  ⇒  7 = 3x',
      steps: ['移項：8 - 1 = 3x', '化簡：7 = 3x', '兩邊同除以 3：x = 7/3']
    }),
    makeQuestion({
      id: 'R-C2', coord: 'C2', stars: 3,
      displayHtml: '-9x - 9 = -1',
      plainText: '-9x - 9 = -1', num: -8, den: 9,
      hint1: '把 -9 移到右邊變 +9：-1 + 9 = 8。',
      hint2: '-9x = 8',
      steps: ['移項：-9x = -1 + 9', '化簡：-9x = 8', '兩邊同除以 -9：x = -8/9']
    }),
    makeQuestion({
      id: 'R-D2', coord: 'D2', stars: 2,
      displayHtml: '3x = 7x - 40',
      plainText: '3x = 7x - 40', num: 10, den: 1,
      hint1: '把 7x 移到左邊變 -7x（或把 -40 移到左邊、3x 移到右邊變正數）。',
      hint2: '40 = 7x - 3x  ⇒  4x = 40',
      steps: ['移項：3x - 7x = -40', '化簡：-4x = -40', '兩邊同除以 -4：x = 10']
    }),
    makeQuestion({
      id: 'R-E2', coord: 'E2', stars: 2,
      displayHtml: '6 + 3x = 7',
      plainText: '6 + 3x = 7', num: 1, den: 3,
      hint1: '把左邊的 +6 移到右邊變 -6。',
      hint2: '3x = 7 - 6  ⇒  3x = 1',
      steps: ['移項：3x = 7 - 6', '化簡：3x = 1', '兩邊同除以 3：x = 1/3']
    }),

    // Row 3
    makeQuestion({
      id: 'R-A3', coord: 'A3', stars: 1,
      displayHtml: `${fracHtml('x', 3)} = -18`,
      plainText: 'x/3 = -18', num: -54, den: 1,
      hint1: '分母是 3，等號兩邊同時乘以 3。',
      hint2: 'x = (-18) × 3',
      steps: ['兩邊同乘以 3：x = (-18) × 3', '計算得 x = -54']
    }),
    makeQuestion({
      id: 'R-B3', coord: 'B3', stars: 1,
      displayHtml: 'x + 13 = -9',
      plainText: 'x + 13 = -9', num: -22, den: 1,
      hint1: '把左邊的 +13 移到右邊變成 -13。',
      hint2: 'x = -9 - 13',
      steps: ['移項：x = -9 - 13', '計算得 x = -22']
    }),
    makeQuestion({
      id: 'R-C3', coord: 'C3', stars: 1,
      displayHtml: '8 + 3x = 11',
      plainText: '8 + 3x = 11', num: 1, den: 1,
      hint1: '先把 +8 移到右邊變 -8。',
      hint2: '3x = 11 - 8  ⇒  3x = 3',
      steps: ['移項：3x = 11 - 8', '化簡：3x = 3', '兩邊同除以 3：x = 1']
    }),
    makeQuestion({
      id: 'R-D3', coord: 'D3', stars: 2,
      displayHtml: '5x - 3 = x + 4',
      plainText: '5x - 3 = x + 4', num: 7, den: 4,
      hint1: '把 x 移到左邊變 -x，把 -3 移到右邊變 +3。',
      hint2: '5x - x = 4 + 3  ⇒  4x = 7',
      steps: ['移項：5x - x = 4 + 3', '化簡：4x = 7', '兩邊同除以 4：x = 7/4']
    }),
    makeQuestion({
      id: 'R-E3', coord: 'E3', stars: 3,
      displayHtml: '-3x = 7x + 7',
      plainText: '-3x = 7x + 7', num: -7, den: 10,
      hint1: '把右邊的 7x 移到左邊變 -7x，注意 -3x - 7x = -10x。',
      hint2: '-10x = 7',
      steps: ['移項：-3x - 7x = 7', '化簡：-10x = 7', '兩邊同除以 -10：x = -7/10']
    }),

    // Row 4
    makeQuestion({
      id: 'R-A4', coord: 'A4', stars: 2,
      displayHtml: '5x - 6 = 12',
      plainText: '5x - 6 = 12', num: 18, den: 5,
      hint1: '先把 -6 移到右邊變成 +6。',
      hint2: '5x = 12 + 6  ⇒  5x = 18',
      steps: ['移項：5x = 12 + 6', '化簡：5x = 18', '兩邊同除以 5：x = 18/5']
    }),
    makeQuestion({
      id: 'R-B4', coord: 'B4', stars: 2,
      displayHtml: '5 = 5x - 1',
      plainText: '5 = 5x - 1', num: 6, den: 5,
      hint1: '把右邊的 -1 移到左邊變成 +1。',
      hint2: '5 + 1 = 5x  ⇒  6 = 5x',
      steps: ['移項：5 + 1 = 5x', '化簡：6 = 5x', '兩邊同除以 5：x = 6/5']
    }),
    makeQuestion({
      id: 'R-C4', coord: 'C4', stars: 2,
      displayHtml: '9x - 5 = -2',
      plainText: '9x - 5 = -2', num: 1, den: 3,
      hint1: '把 -5 移到右邊變成 +5，算算看 -2 + 5 是多少。',
      hint2: '9x = 3（最後別忘了約分！）',
      steps: ['移項：9x = -2 + 5 = 3', '兩邊同除以 9：x = 3/9', '約分得 x = 1/3']
    }),
    makeQuestion({
      id: 'R-D4', coord: 'D4', stars: 3,
      displayHtml: `4x = ${fracHtml(1, 5)}`,
      plainText: '4x = 1/5', num: 1, den: 20,
      hint1: '等號兩邊同時除以 4（也就是乘以 1/4）。',
      hint2: `x = ${fracHtml(1, 5)} × ${fracHtml(1, 4)}`,
      steps: ['兩邊同除以 4（即乘以 1/4）', 'x = (1/5) × (1/4) = 1/20']
    }),
    makeQuestion({
      id: 'R-E4', coord: 'E4', stars: 2,
      displayHtml: '3x + 1 + 2x = 10',
      plainText: '3x + 1 + 2x = 10', num: 9, den: 5,
      hint1: '先合併左邊的 3x 與 +2x 得到 5x，再把 +1 移到右邊。',
      hint2: '5x + 1 = 10  ⇒  5x = 9',
      steps: ['合併同類項：5x + 1 = 10', '移項：5x = 10 - 1 = 9', '兩邊同除以 5：x = 9/5']
    }),

    // Row 5
    makeQuestion({
      id: 'R-A5', coord: 'A5', stars: 3,
      displayHtml: `${fracHtml(3, 5)}x = 10`,
      plainText: '(3/5)x = 10', num: 50, den: 3,
      hint1: '係數是 3/5，等號兩邊同時乘以它的倒數 5/3。',
      hint2: `x = 10 × ${fracHtml(5, 3)}`,
      steps: ['兩邊同乘以 5/3：x = 10 × (5/3)', '計算得 x = 50/3']
    }),
    makeQuestion({
      id: 'R-B5', coord: 'B5', stars: 2,
      displayHtml: `${fracHtml(3, 4)}x = 15`,
      plainText: '(3/4)x = 15', num: 20, den: 1,
      hint1: '等號兩邊同時乘以 3/4 的倒數 4/3，可以先約分再乘！',
      hint2: `x = 15 × ${fracHtml(4, 3)} = 5 × 4`,
      steps: ['兩邊同乘以 4/3：x = 15 × (4/3)', '15 與 3 約分得 5：x = 5 × 4 = 20']
    }),
    makeQuestion({
      id: 'R-C5', coord: 'C5', stars: 1,
      displayHtml: '7 - x = 12',
      plainText: '7 - x = 12', num: -5, den: 1,
      hint1: '把 7 移到右邊變 -7，左邊剩下 -x（負 x）。',
      hint2: '-x = 12 - 7 = 5，所以 x = ?',
      steps: ['移項：-x = 12 - 7 = 5', '兩邊同乘 -1：x = -5']
    }),
    makeQuestion({
      id: 'R-D5', coord: 'D5', stars: 2,
      displayHtml: '11x - 9 = 12x - 15',
      plainText: '11x - 9 = 12x - 15', num: 6, den: 1,
      hint1: '把 11x 移到右邊、-15 移到左邊，係數直接變成正數！',
      hint2: '-9 + 15 = 12x - 11x  ⇒  6 = x',
      steps: ['移項：-9 + 15 = 12x - 11x', '化簡得 x = 6']
    }),
    makeQuestion({
      id: 'R-E5', coord: 'E5', stars: 3,
      displayHtml: '15 - 5x = 2x + 18',
      plainText: '15 - 5x = 2x + 18', num: -3, den: 7,
      hint1: '把 -5x 移到右邊變 +5x，把 +18 移到左邊變 -18。',
      hint2: '15 - 18 = 2x + 5x  ⇒  -3 = 7x',
      steps: ['移項：15 - 18 = 2x + 5x', '化簡：-3 = 7x', '兩邊同除以 7：x = -3/7']
    })
  ];

  // 綠軍部隊部署圖（紅軍進攻綠軍時作答）
  const GREEN_BOARD_CLASSIC = [
    // Row 1
    makeQuestion({
      id: 'G-A1', coord: 'A1', stars: 1,
      displayHtml: `${fracHtml('x', 4)} = -5`,
      plainText: 'x/4 = -5', num: -20, den: 1,
      hint1: '分母是 4，兩邊同時乘以 4。',
      hint2: 'x = (-5) × 4',
      steps: ['兩邊同乘以 4：x = (-5) × 4', '計算得 x = -20']
    }),
    makeQuestion({
      id: 'G-B1', coord: 'B1', stars: 2,
      displayHtml: '-4x - 9 = 2x + 15',
      plainText: '-4x - 9 = 2x + 15', num: -4, den: 1,
      hint1: '把 2x 移到左邊變 -2x，把 -9 移到右邊變 +9。',
      hint2: '-4x - 2x = 15 + 9  ⇒  -6x = 24',
      steps: ['移項：-4x - 2x = 15 + 9', '化簡：-6x = 24', '兩邊同除以 -6：x = -4']
    }),
    makeQuestion({
      id: 'G-C1', coord: 'C1', stars: 2,
      displayHtml: '-2x - 5 = -4x + 15',
      plainText: '-2x - 5 = -4x + 15', num: 10, den: 1,
      hint1: '把 -4x 移到左邊變 +4x，把 -5 移到右邊變 +5。',
      hint2: '-2x + 4x = 15 + 5  ⇒  2x = 20',
      steps: ['移項：-2x + 4x = 15 + 5', '化簡：2x = 20', '兩邊同除以 2：x = 10']
    }),
    makeQuestion({
      id: 'G-D1', coord: 'D1', stars: 1,
      displayHtml: '7x + 11 = 25',
      plainText: '7x + 11 = 25', num: 2, den: 1,
      hint1: '把 +11 移到右邊變成 -11。',
      hint2: '7x = 25 - 11  ⇒  7x = 14',
      steps: ['移項：7x = 25 - 11 = 14', '兩邊同除以 7：x = 2']
    }),
    makeQuestion({
      id: 'G-E1', coord: 'E1', stars: 2,
      displayHtml: '6x = 7',
      plainText: '6x = 7', num: 7, den: 6,
      hint1: '兩邊同時除以 x 前面的係數 6。',
      hint2: `x = ${fracHtml(7, 6)}`,
      steps: ['兩邊同除以 6：x = 7/6']
    }),

    // Row 2
    makeQuestion({
      id: 'G-A2', coord: 'A2', stars: 2,
      displayHtml: `${fracHtml(4, 5)}x = 20`,
      plainText: '(4/5)x = 20', num: 25, den: 1,
      hint1: '兩邊同時乘以 4/5 的倒數 5/4，先用 20 和 4 約分！',
      hint2: `x = 20 × ${fracHtml(5, 4)} = 5 × 5`,
      steps: ['兩邊同乘以 5/4：x = 20 × (5/4)', '20 與 4 約分得 5：x = 5 × 5 = 25']
    }),
    makeQuestion({
      id: 'G-B2', coord: 'B2', stars: 2,
      displayHtml: '6x + 2 = 2x + 14',
      plainText: '6x + 2 = 2x + 14', num: 3, den: 1,
      hint1: '把 2x 移到左邊變 -2x，把 +2 移到右邊變 -2。',
      hint2: '6x - 2x = 14 - 2  ⇒  4x = 12',
      steps: ['移項：6x - 2x = 14 - 2', '化簡：4x = 12', '兩邊同除以 4：x = 3']
    }),
    makeQuestion({
      id: 'G-C2', coord: 'C2', stars: 2,
      displayHtml: '3x - 4 = -2x + 11',
      plainText: '3x - 4 = -2x + 11', num: 3, den: 1,
      hint1: '把 -2x 移到左邊變 +2x，把 -4 移到右邊變 +4。',
      hint2: '3x + 2x = 11 + 4  ⇒  5x = 15',
      steps: ['移項：3x + 2x = 11 + 4', '化簡：5x = 15', '兩邊同除以 5：x = 3']
    }),
    makeQuestion({
      id: 'G-D2', coord: 'D2', stars: 1,
      displayHtml: '8 - x = 10',
      plainText: '8 - x = 10', num: -2, den: 1,
      hint1: '把 8 移到右邊變 -8，左邊留著 -x。',
      hint2: '-x = 10 - 8 = 2',
      steps: ['移項：-x = 10 - 8 = 2', '兩邊同乘 -1：x = -2']
    }),
    makeQuestion({
      id: 'G-E2', coord: 'E2', stars: 3,
      displayHtml: `${fracHtml(3, 4)}x = 5`,
      plainText: '(3/4)x = 5', num: 20, den: 3,
      hint1: '兩邊同時乘以 3/4 的倒數 4/3。',
      hint2: `x = 5 × ${fracHtml(4, 3)}`,
      steps: ['兩邊同乘以 4/3：x = 5 × (4/3)', '計算得 x = 20/3']
    }),

    // Row 3
    makeQuestion({
      id: 'G-A3', coord: 'A3', stars: 3,
      displayHtml: '3 - 10x = 2x - 8',
      plainText: '3 - 10x = 2x - 8', num: 11, den: 12,
      hint1: '把 -10x 移到右邊變 +10x，把 -8 移到左邊變 +8。',
      hint2: '3 + 8 = 2x + 10x  ⇒  11 = 12x',
      steps: ['移項：3 + 8 = 2x + 10x', '化簡：11 = 12x', '兩邊同除以 12：x = 11/12']
    }),
    makeQuestion({
      id: 'G-B3', coord: 'B3', stars: 1,
      displayHtml: `-${fracHtml('x', 20)} = -3`,
      plainText: '-x/20 = -3', num: 60, den: 1,
      hint1: '兩邊同時乘以 -20（負負得正！）。',
      hint2: 'x = (-3) × (-20)',
      steps: ['兩邊同乘以 -20：x = (-3) × (-20)', '計算得 x = 60']
    }),
    makeQuestion({
      id: 'G-C3', coord: 'C3', stars: 1,
      displayHtml: '-10 + x = 12',
      plainText: '-10 + x = 12', num: 22, den: 1,
      hint1: '把左邊的 -10 移到右邊變成 +10。',
      hint2: 'x = 12 + 10',
      steps: ['移項：x = 12 + 10', '計算得 x = 22']
    }),
    makeQuestion({
      id: 'G-D3', coord: 'D3', stars: 2,
      displayHtml: '4x + 3 = 8',
      plainText: '4x + 3 = 8', num: 5, den: 4,
      hint1: '先把 +3 移到右邊變 -3。',
      hint2: '4x = 8 - 3  ⇒  4x = 5',
      steps: ['移項：4x = 8 - 3 = 5', '兩邊同除以 4：x = 5/4']
    }),
    makeQuestion({
      id: 'G-E3', coord: 'E3', stars: 2,
      displayHtml: '5 + 2x = 6',
      plainText: '5 + 2x = 6', num: 1, den: 2,
      hint1: '把左邊的 5 移到右邊變 -5。',
      hint2: '2x = 6 - 5  ⇒  2x = 1',
      steps: ['移項：2x = 6 - 5 = 1', '兩邊同除以 2：x = 1/2']
    }),

    // Row 4
    makeQuestion({
      id: 'G-A4', coord: 'A4', stars: 2,
      displayHtml: '8x = 4',
      plainText: '8x = 4', num: 1, den: 2,
      hint1: '兩邊同時除以 8，記得把 4/8 約分到最簡分數！',
      hint2: `x = ${fracHtml(4, 8)}（分子分母同除以 4）`,
      steps: ['兩邊同除以 8：x = 4/8', '約分得 x = 1/2']
    }),
    makeQuestion({
      id: 'G-B4', coord: 'B4', stars: 3,
      displayHtml: '-2x = 5x - 4',
      plainText: '-2x = 5x - 4', num: 4, den: 7,
      hint1: '把 5x 移到左邊變 -5x（或把 -2x 移到右邊、-4 移到左邊）。',
      hint2: '4 = 5x + 2x  ⇒  4 = 7x',
      steps: ['移項：-2x - 5x = -4', '化簡：-7x = -4', '兩邊同除以 -7：x = 4/7']
    }),
    makeQuestion({
      id: 'G-C4', coord: 'C4', stars: 3,
      displayHtml: '-2x + 2 = x - 5',
      plainText: '-2x + 2 = x - 5', num: 7, den: 3,
      hint1: '把 -2x 移到右邊變 +2x，把 -5 移到左邊變 +5。',
      hint2: '2 + 5 = x + 2x  ⇒  7 = 3x',
      steps: ['移項：2 + 5 = x + 2x', '化簡：7 = 3x', '兩邊同除以 3：x = 7/3']
    }),
    makeQuestion({
      id: 'G-D4', coord: 'D4', stars: 2,
      displayHtml: '6 = 5x + 2',
      plainText: '6 = 5x + 2', num: 4, den: 5,
      hint1: '把右邊的 +2 移到左邊變 -2。',
      hint2: '6 - 2 = 5x  ⇒  4 = 5x',
      steps: ['移項：6 - 2 = 5x', '化簡：4 = 5x', '兩邊同除以 5：x = 4/5']
    }),
    makeQuestion({
      id: 'G-E4', coord: 'E4', stars: 2,
      displayHtml: '7 = 3x',
      plainText: '7 = 3x', num: 7, den: 3,
      hint1: '兩邊同時除以 x 的係數 3。',
      hint2: `x = ${fracHtml(7, 3)}`,
      steps: ['兩邊同除以 3：x = 7/3']
    }),

    // Row 5
    makeQuestion({
      id: 'G-A5', coord: 'A5', stars: 2,
      displayHtml: '7x = 3x - 40',
      plainText: '7x = 3x - 40', num: -10, den: 1,
      hint1: '把 3x 移到左邊變成 -3x。',
      hint2: '7x - 3x = -40  ⇒  4x = -40',
      steps: ['移項：7x - 3x = -40', '化簡：4x = -40', '兩邊同除以 4：x = -10']
    }),
    makeQuestion({
      id: 'G-B5', coord: 'B5', stars: 1,
      displayHtml: '7 + 2x = 9',
      plainText: '7 + 2x = 9', num: 1, den: 1,
      hint1: '把左邊的 7 移到右邊變成 -7。',
      hint2: '2x = 9 - 7  ⇒  2x = 2',
      steps: ['移項：2x = 9 - 7 = 2', '兩邊同除以 2：x = 1']
    }),
    makeQuestion({
      id: 'G-C5', coord: 'C5', stars: 3,
      displayHtml: `3x = ${fracHtml(1, 4)}`,
      plainText: '3x = 1/4', num: 1, den: 12,
      hint1: '等號兩邊同時除以 3（即乘以 1/3）。',
      hint2: `x = ${fracHtml(1, 4)} × ${fracHtml(1, 3)}`,
      steps: ['兩邊同乘以 1/3', 'x = (1/4) × (1/3) = 1/12']
    }),
    makeQuestion({
      id: 'G-D5', coord: 'D5', stars: 3,
      displayHtml: '-7x + 5 = -1',
      plainText: '-7x + 5 = -1', num: 6, den: 7,
      hint1: '把 +5 移到右邊變成 -5：-1 - 5 = -6。',
      hint2: '-7x = -6（負負得正）',
      steps: ['移項：-7x = -1 - 5 = -6', '兩邊同除以 -7：x = 6/7']
    }),
    makeQuestion({
      id: 'G-E5', coord: 'E5', stars: 3,
      displayHtml: '12 = -5x + 3',
      plainText: '12 = -5x + 3', num: -9, den: 5,
      hint1: '把右邊的 +3 移到左邊變 -3，得到 9 = -5x。',
      hint2: '9 = -5x，兩邊同除以 -5',
      steps: ['移項：12 - 3 = -5x', '化簡：9 = -5x', '兩邊同除以 -5：x = -9/5']
    })
  ];

  // =========================================================================
  // 動態題目生成器（針對基礎護航版與混合版星級配置，防背題）
  // =========================================================================

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /**
   * 產生 ⭐ 基礎一步題（全整數解，照顧 3～45 分同學）
   */
  function genStar1Basic(idx) {
    const kind = idx % 4;
    let ans = pick([-9, -8, -7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12]);
    if (kind === 0) {
      // x + a = b
      const a = randInt(2, 12);
      const b = ans + a;
      return makeQuestion({
        id: `B1-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        stars: 1,
        displayHtml: `x + ${a} = ${b}`,
        plainText: `x + ${a} = ${b}`,
        num: ans, den: 1,
        hint1: `把左邊的 +${a} 移到等號右邊，記得變成 -${a}！`,
        hint2: `x = ${b} - ${a}`,
        steps: [`移項：x = ${b} - ${a}`, `計算得 x = ${ans}`]
      });
    }
    if (kind === 1) {
      // x - a = b
      const a = randInt(2, 12);
      const b = ans - a;
      return makeQuestion({
        id: `B1-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        stars: 1,
        displayHtml: `x - ${a} = ${b}`,
        plainText: `x - ${a} = ${b}`,
        num: ans, den: 1,
        hint1: `把左邊的 -${a} 移到等號右邊，記得變成 +${a}！`,
        hint2: `x = ${b} + ${a}`,
        steps: [`移項：x = ${b} + ${a}`, `計算得 x = ${ans}`]
      });
    }
    if (kind === 2) {
      // a x = b
      const a = pick([-5, -4, -3, -2, 2, 3, 4, 5, 6]);
      ans = pick([-7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7]);
      const b = a * ans;
      return makeQuestion({
        id: `B1-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        stars: 1,
        displayHtml: `${a}x = ${b}`,
        plainText: `${a}x = ${b}`,
        num: ans, den: 1,
        hint1: `等號兩邊同時除以 x 前面的數字 ${a}。`,
        hint2: `x = ${b} ÷ (${a})`,
        steps: [`兩邊同除以 ${a}：x = ${b} ÷ (${a})`, `計算得 x = ${ans}`]
      });
    }
    // x / a = ans
    const den = pick([2, 3, 4, 5, 6]);
    const q = pick([-6, -5, -4, -3, -2, 2, 3, 4, 5, 6]);
    const realAns = den * q;
    return makeQuestion({
      id: `B1-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      stars: 1,
      displayHtml: `${fracHtml('x', den)} = ${q}`,
      plainText: `x/${den} = ${q}`,
      num: realAns, den: 1,
      hint1: `分母是 ${den}，等號兩邊同時乘以 ${den}。`,
      hint2: `x = ${q} × ${den}`,
      steps: [`兩邊同乘以 ${den}：x = ${q} × ${den}`, `計算得 x = ${realAns}`]
    });
  }

  /**
   * 產生 ⭐⭐ 兩步整數移項題
   */
  function genStar2Int(idx) {
    const ans = pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7]);
    const a = pick([2, 3, 4, 5]);
    const b = randInt(1, 9);
    const sub = idx % 2 === 0;
    const rhs = sub ? a * ans - b : a * ans + b;
    const op = sub ? '-' : '+';
    const invOp = sub ? '+' : '-';
    return makeQuestion({
      id: `B2-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      stars: 2,
      displayHtml: `${a}x ${op} ${b} = ${rhs}`,
      plainText: `${a}x ${op} ${b} = ${rhs}`,
      num: ans, den: 1,
      hint1: `先把左邊的 ${op} ${b} 移到右邊變成 ${invOp} ${b}。`,
      hint2: `${a}x = ${rhs} ${invOp} ${b}  ⇒  ${a}x = ${a * ans}`,
      steps: [
        `移項：${a}x = ${rhs} ${invOp} ${b} = ${a * ans}`,
        `兩邊同除以 ${a}：x = ${ans}`
      ]
    });
  }

  /**
   * 產生 ⭐⭐ 簡易分數 / 雙邊移項整數題
   */
  function genStar2Mixed(idx) {
    if (idx % 2 === 0) {
      // ax + b = cx + d （整數解）
      const ans = pick([-5, -4, -3, -2, 2, 3, 4, 5, 6]);
      const c = randInt(1, 4);
      const diff = randInt(2, 4);
      const a = c + diff;
      const b = randInt(1, 8);
      const d = diff * ans + b;
      const dText = d === 0 ? '' : (d > 0 ? `+ ${d}` : `- ${Math.abs(d)}`);
      return makeQuestion({
        id: `M2-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        stars: 2,
        displayHtml: `${a}x + ${b} = ${c === 1 ? 'x' : c + 'x'} ${dText}`,
        plainText: `${a}x + ${b} = ${c === 1 ? 'x' : c + 'x'} ${dText}`,
        num: ans, den: 1,
        hint1: `把右邊的 ${c === 1 ? 'x' : c + 'x'} 移到左邊相減，把 +${b} 移到右邊變成 -${b}。`,
        hint2: `${diff}x = ${d - b}`,
        steps: [
          `移項：${a}x - ${c === 1 ? 'x' : c + 'x'} = ${d} - ${b}`,
          `化簡：${diff}x = ${d - b}`,
          `兩邊同除以 ${diff}：x = ${ans}`
        ]
      });
    }
    // 簡易分數題 ax + b = c (a > 0, 正負簡分數)
    const a = pick([2, 3, 4, 5, 6]);
    const b = randInt(1, 7);
    const numRaw = pick([1, 2, 3, 5, 7, -1, -3, -5]);
    const rhs = numRaw + b;
    const red = reduceFrac(numRaw, a);
    return makeQuestion({
      id: `M2F-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      stars: 2,
      displayHtml: `${a}x + ${b} = ${rhs}`,
      plainText: `${a}x + ${b} = ${rhs}`,
      num: red.num, den: red.den,
      hint1: `先把 +${b} 移到右邊變成 -${b}。`,
      hint2: `${a}x = ${rhs} - ${b} = ${numRaw}${gcd(numRaw, a) > 1 ? '（記得約分！）' : ''}`,
      steps: [
        `移項：${a}x = ${rhs} - ${b} = ${numRaw}`,
        `兩邊同除以 ${a}：x = ${numRaw}/${a}` + (gcd(numRaw, a) > 1 ? ` = ${red.num}/${red.den}` : '')
      ]
    });
  }

  /**
   * 建構 25 題陣列並綁定 A1..E5 座標
   * @param {'basic'|'mixed'|'classic'} tier
   * @param {'red'|'green'} boardOwner 地圖屬於哪一軍（決定經典版用哪張圖）
   * @param {boolean} randomize 是否洗牌/重新生成變題
   */
  function buildBoardQuestions(tier, boardOwner, randomize) {
    const classicSource = boardOwner === 'red' ? RED_BOARD_CLASSIC : GREEN_BOARD_CLASSIC;
    let list = [];

    if (tier === 'classic') {
      list = classicSource.map((q) => Object.assign({}, q));
      if (randomize) {
        list = shuffle(list);
      }
    } else if (tier === 'basic') {
      // 基礎護航版：10 題 ⭐ 一步整數 + 10 題 ⭐⭐ 兩步整數 + 5 題 ⭐⭐⭐ 雙邊整數（皆為整數解）
      const seenPlain = new Set();
      const pushUnique = (genFn, count, forceStars) => {
        let tries = 0;
        let added = 0;
        while (added < count && tries < 200) {
          tries++;
          const q = genFn(tries + added * 3);
          if (forceStars) q.stars = forceStars;
          if (!seenPlain.has(q.plainText)) {
            seenPlain.add(q.plainText);
            list.push(q);
            added++;
          }
        }
      };
      pushUnique(genStar1Basic, 10, 1);
      pushUnique(genStar2Int, 10, 2);
      pushUnique((i) => genStar2Mixed(i * 2), 5, 3); // 偶數 index 必為雙邊整數題
      list = shuffle(list);
    } else {
      // mixed（全班漸進混合版）：10 題 ⭐ + 10 題 ⭐⭐ + 5 題 ⭐⭐⭐
      const classicStar1 = classicSource.filter((q) => q.stars === 1);
      const classicStar2 = classicSource.filter((q) => q.stars === 2);
      const classicStar3 = classicSource.filter((q) => q.stars === 3);

      const seenPlain = new Set();
      const s1 = [];
      // 先取原版中 ⭐ 題，不足的由生成器補足 10 題
      classicStar1.forEach((q) => {
        if (!seenPlain.has(q.plainText) && s1.length < 4) {
          seenPlain.add(q.plainText);
          s1.push(Object.assign({}, q));
        }
      });
      let guard = 0;
      while (s1.length < 10 && guard < 150) {
        guard++;
        const q = genStar1Basic(guard);
        if (!seenPlain.has(q.plainText)) {
          seenPlain.add(q.plainText);
          s1.push(q);
        }
      }

      const s2 = [];
      shuffle(classicStar2).forEach((q) => {
        if (!seenPlain.has(q.plainText) && s2.length < 6) {
          seenPlain.add(q.plainText);
          s2.push(Object.assign({}, q));
        }
      });
      guard = 0;
      while (s2.length < 10 && guard < 150) {
        guard++;
        const q = genStar2Mixed(guard);
        if (!seenPlain.has(q.plainText)) {
          seenPlain.add(q.plainText);
          s2.push(q);
        }
      }

      const s3 = shuffle(classicStar3).slice(0, 5).map((q) => Object.assign({}, q));
      list = shuffle([...s1, ...s2, ...s3]);
    }

    // 依序綁定座標 A1..E5（row-major）
    const coords = [];
    for (let r = 0; r < ROWS.length; r++) {
      for (let c = 0; c < COLS.length; c++) {
        coords.push(`${COLS[c]}${ROWS[r]}`);
      }
    }

    return list.slice(0, 25).map((q, idx) => Object.assign({}, q, { coord: coords[idx] }));
  }

  /**
   * 驗證學生輸入答案
   * @param {Object} question
   * @param {string} rawInput 例如 "-24", "10/3", "-8/9", "3/9"
   * @returns {{ status: 'invalid'|'unsimplified'|'correct'|'wrong', message: string, parsed?: {num:number, den:number} }}
   */
  function evaluateAnswer(question, rawInput) {
    const cleaned = (rawInput || '').trim().replace(/\s+/g, '');
    if (!cleaned) {
      return { status: 'invalid', message: '請先輸入答案再發射砲彈！' };
    }

    let inNum, inDen;
    if (cleaned.includes('/')) {
      const parts = cleaned.split('/');
      if (parts.length !== 2 || parts[0] === '' || parts[1] === '') {
        return { status: 'invalid', message: '分數格式不完整，請確認分子與分母！' };
      }
      if (!/^[+-]?\d+$/.test(parts[0]) || !/^[+-]?\d+$/.test(parts[1])) {
        return { status: 'invalid', message: '分子與分母只能填入整數喔！' };
      }
      inNum = parseInt(parts[0], 10);
      inDen = parseInt(parts[1], 10);
      if (inDen === 0) {
        return { status: 'invalid', message: '分母不能為 0 喔！請檢查算式。' };
      }
    } else if (/^[+-]?\d+$/.test(cleaned)) {
      inNum = parseInt(cleaned, 10);
      inDen = 1;
    } else {
      return { status: 'invalid', message: '請輸入整數或分數（例如 -24 或 -8/9）。' };
    }

    // 數學上是否等值？ inNum / inDen === question.num / question.den
    const isEquivalent = inNum * question.den === question.num * inDen;
    if (!isEquivalent) {
      return {
        status: 'wrong',
        message: '答案不正確，這是一顆不會爆炸的啞彈！',
        parsed: { num: inNum, den: inDen }
      };
    }

    // 等值但檢查分母正負與是否最簡約分
    if (inDen < 0) {
      return {
        status: 'unsimplified',
        message: '負號請寫在分子或分數前方（勿留在分母），修正後再發射！（不計啞彈）'
      };
    }

    if (question.den === 1 && (inDen !== 1 || cleaned.includes('/'))) {
      return {
        status: 'unsimplified',
        message: `數值正確！但這個分數可以化簡為整數（例如 ${question.num}），請化簡後再發射！（不計啞彈）`
      };
    }

    if (gcd(inNum, inDen) > 1) {
      return {
        status: 'unsimplified',
        message: '數值正確，但還不是最簡分數喔！請約分後再發射！（不計啞彈）'
      };
    }

    return {
      status: 'correct',
      message: '運算精準！砲彈成功引爆！',
      parsed: { num: inNum, den: inDen }
    };
  }

  global.BattleQuestions = {
    COLS,
    ROWS,
    buildBoardQuestions,
    evaluateAnswer,
    formatAnswerText,
    formatAnswerHtml,
    fracHtml
  };
})(window);
