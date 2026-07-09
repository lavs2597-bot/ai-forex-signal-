/* =========================================================
   AI FOREX SIGNAL PRO
   SCRIPT.JS - PART 1/4 (Configuration, Globals, API & Cache)
========================================================= */

/* ===========================
   TWELVE DATA API
=========================== */
const API_KEY = "e8023bf6326443799ed80e8ae432101b";
const API_URL = "https://api.twelvedata.com/time_series";

/* ===========================
   SETTINGS
=========================== */
const SETTINGS = {
    interval: "1min",
    outputSize: 200,     // Exact required historical candles
    historyLimit: 20,    // Last 20 signals limit
    emaFast: 9,
    emaSlow: 21,
    rsiPeriod: 14,
    atrPeriod: 14,
    macdFast: 12,
    macdSlow: 26,
    macdSignal: 9
};

/* ===========================
   AVAILABLE PAIRS
=========================== */
const PAIRS = [
    "EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CAD",
    "EUR/JPY", "GBP/JPY", "EUR/GBP", "AUD/JPY", "NZD/USD"
];

/* ===========================
   APPLICATION STATE & DATA CACHE
=========================== */
const app = {
    candles: [],
    currentPair: "EUR/USD",
    signal: "WAIT",
    confidence: 0,
    bullishChance: 0,
    bearishChance: 0,
    history: [],
    cache: new Map(), // In-memory local cache structure to minimize duplicate requests
    cacheTTL: 30000   // 30 Seconds cache expiration time window
};

/* ===========================
   DOM ELEMENTS
=========================== */
const pairSelect = document.getElementById("pair");
const signalStatus = document.getElementById("signalStatus");
const livePrice = document.getElementById("livePrice");
const confidence = document.getElementById("confidence");
const bullChance = document.getElementById("bullChance");
const bearChance = document.getElementById("bearChance");
const prediction = document.getElementById("prediction");
const trend = document.getElementById("trend");
const strength = document.getElementById("strength");
const momentum = document.getElementById("momentum");
const support = document.getElementById("support");
const resistance = document.getElementById("resistance");
const ema9 = document.getElementById("ema9");
const ema21 = document.getElementById("ema21");
const rsi = document.getElementById("rsi");
const macd = document.getElementById("macd");
const atr = document.getElementById("atr");
const score = document.getElementById("score");
const reasonList = document.getElementById("reasonList");
const historyBody = document.getElementById("historyBody");
const bestPair = document.getElementById("bestPair");
const bestSignal = document.getElementById("bestSignal");
const scannerScore = document.getElementById("scannerScore");
const timer = document.getElementById("timer");
const generateBtn = document.getElementById("generateBtn");
const scanBtn = document.getElementById("scanBtn");
const marketStatus = document.getElementById("marketStatus"); // Bound directly to map with CSS rule

/* ===========================
   API / MARKET DATA LOADER
=========================== */

/**
 * Fetches accurate OHLC candles from TwelveData API or reads from local active cache.
 * @param {string} symbol - Forex pair ticker (e.g. "EUR/USD").
 * @returns {Promise<Array>} Normalized candlestick chronological history list.
 */
async function fetchMarketData(symbol) {
    const now = Date.now();
    
    // Check if valid data is preserved in cache
    if (app.cache.has(symbol)) {
        const cachedItem = app.cache.get(symbol);
        if (now - cachedItem.timestamp < app.cache.cacheTTL) {
            return cachedItem.data;
        }
    }

    const url = `${API_URL}?symbol=${symbol}&interval=${SETTINGS.interval}&outputsize=${SETTINGS.outputSize}&apikey=${API_KEY}`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP Error Status: ${response.status}`);
        }
        
        const resData = await response.json();
        
        if (resData.status === "error" || !resData.values) {
            throw new Error(resData.message || "Invalid payload schema received from TwelveData.");
        }

        // Chronological sorting (TwelveData yields newest first, we reverse to arrange index 0 as oldest)
        const parsedCandles = resData.values.map(candle => ({
            time: new Date(candle.datetime).getTime(),
            open: parseFloat(candle.open),
            high: parseFloat(candle.high),
            low: parseFloat(candle.low),
            close: parseFloat(candle.close)
        })).reverse();

        // Update active map cache
        app.cache.set(symbol, {
            timestamp: now,
            data: parsedCandles
        });

        return parsedCandles;
    } catch (err) {
        console.error(`[Data Loader Error] For pair ${symbol}:`, err.message);
        throw err;
    }
}

/**
 * Orchestrates UI action triggering for targeted market asset load updates.
 */
async function loadMarketData() {
    if (generateBtn) generateBtn.disabled = true;
    
    try {
        const candles = await fetchMarketData(app.currentPair);
        app.candles = candles;
        
        // Update Live Price display instantly
        if (livePrice && app.candles.length > 0) {
            livePrice.innerText = app.candles[app.candles.length - 1].close.toFixed(5);
        }

        // Processing Pipeline Hooks (Calculations will be chained right here in Part 2)
        runIndicatorPipeline();

    } catch (err) {
        alert(`Failed to sync market asset feed: ${err.message}`);
    } finally {
        if (generateBtn) generateBtn.disabled = false;
    }
}

/* ===========================
   EVENT LISTENERS
=========================== */
if (pairSelect) {
    pairSelect.addEventListener("change", () => {
        app.currentPair = pairSelect.value;
        loadMarketData();
    });
}

if (generateBtn) {
    generateBtn.addEventListener("click", () => {
        loadMarketData();
    });
}

// Initial placeholder handler to compile without throwing reference errors
function runIndicatorPipeline() {
    console.log("Data synced successfully. Ready for Part 2 mathematical calculations.");
}/* =========================================================
   AI FOREX SIGNAL PRO
   SCRIPT.JS - PART 2/4 (Localized Mathematical Engines)
========================================================= */

/* ===========================
   EMA ENGINE
=========================== */

/**
 * Calculates Exponential Moving Average arrays locally.
 * Formula: EMA = (Close - Previous_EMA) * Multiplier + Previous_EMA
 * @param {Array<number>} data - Array of close prices.
 * @param {number} period - Mathematical lookback period (9 or 21).
 * @returns {Array<number>} Complete computed historical EMA sequence matching price indexes.
 */
function calculateEMA(data, period) {
    const emaArray = new Array(data.length).fill(0);
    if (data.length < period) return emaArray;

    // Use SMA of first window as initial baseline seed for EMA calculation
    let sum = 0;
    for (let i = 0; i < period; i++) {
        sum += data[i];
    }
    const sma = sum / period;
    emaArray[period - 1] = sma;

    const multiplier = 2 / (period + 1);

    for (let i = period; i < data.length; i++) {
        emaArray[i] = (data[i] - emaArray[i - 1]) * multiplier + emaArray[i - 1];
    }

    return emaArray;
}

/* ===========================
   RSI ENGINE (WILDER SMOOTHING METHOD)
=========================== */

/**
 * Calculates Relative Strength Index arrays strictly matching Welles Wilder's formula.
 * @param {Array<number>} data - Array of close prices.
 * @param {number} period - Standard tracking lookback window (14).
 * @returns {Array<number>} Complete computed historical RSI array list.
 */
function calculateRSI(data, period) {
    const rsiArray = new Array(data.length).fill(50); // Midpoint baseline default
    if (data.length <= period) return rsiArray;

    let gains = 0;
    let losses = 0;

    // Compile initial candle gain/loss step metrics
    for (let i = 1; i <= period; i++) {
        const difference = data[i] - data[i - 1];
        if (difference > 0) {
            gains += difference;
        } else {
            losses -= difference;
        }
    }

    let avgGain = gains / period;
    let avgLoss = losses / period;

    rsiArray[period] = avgLoss === 0 ? 100 : 100 - (100 / (1 + (avgGain / avgLoss)));

    // Wilder Smoothing modification step loop across tracking timeline
    for (let i = period + 1; i < data.length; i++) {
        const difference = data[i] - data[i - 1];
        const currentGain = difference > 0 ? difference : 0;
        const currentLoss = difference < 0 ? -difference : 0;

        avgGain = ((avgGain * (period - 1)) + currentGain) / period;
        avgLoss = ((avgLoss * (period - 1)) + currentLoss) / period;

        if (avgLoss === 0) {
            rsiArray[i] = 100;
        } else {
            const rs = avgGain / avgLoss;
            rsiArray[i] = 100 - (100 / (1 + rs));
        }
    }

    return rsiArray;
}

/* ===========================
   MACD ENGINE
=========================== */

/**
 * Calculates standard Moving Average Convergence Divergence configurations locally.
 * MACD Line = 12 EMA - 26 EMA | Signal Line = 9 EMA of MACD Line | Histogram = Difference
 * @param {Array<number>} data - Close prices data stream.
 * @returns {Object} Arrays containing calculated macdLine, signalLine, and histogram data.
 */
function calculateMACD(data) {
    const ema12 = calculateEMA(data, SETTINGS.macdFast);
    const ema26 = calculateEMA(data, SETTINGS.macdSlow);
    
    const macdLine = new Array(data.length).fill(0);
    for (let i = 0; i < data.length; i++) {
        macdLine[i] = ema12[i] - ema26[i];
    }

    // Filter out historical noise leading up to slow period initialization baseline
    const truncatedMacd = macdLine.slice(SETTINGS.macdSlow - 1);
    const calculatedSignalPart = calculateEMA(truncatedMacd, SETTINGS.macdSignal);
    
    const signalLine = new Array(data.length).fill(0);
    // Align indices matching structural arrays back together seamlessly
    let signalIndex = 0;
    for (let i = SETTINGS.macdSlow - 1; i < data.length; i++) {
        signalLine[i] = calculatedSignalPart[signalIndex++];
    }

    const histogram = new Array(data.length).fill(0);
    for (let i = SETTINGS.macdSlow + SETTINGS.macdSignal - 2; i < data.length; i++) {
        histogram[i] = macdLine[i] - signalLine[i];
    }

    return { macdLine, signalLine, histogram };
}

/* ===========================
   ATR ENGINE
=========================== */

/**
 * Calculates Average True Range values mapping local volatility parameters.
 * True Range = Max(High - Low, Abs(High - PrevClose), Abs(Low - PrevClose))
 * @param {Array<Object>} candles - Standard OHLC chronological object history array.
 * @param {number} period - Mathematical lookback configuration (14).
 * @returns {Array<number>} Filtered chronological array maps tracking market risk limits.
 */
function calculateATR(candles, period) {
    const atrArray = new Array(candles.length).fill(0);
    if (candles.length <= period) return atrArray;

    const trueRanges = new Array(candles.length).fill(0);
    trueRanges[0] = candles[0].high - candles[0].low;

    for (let i = 1; i < candles.length; i++) {
        const hL = candles[i].high - candles[i].low;
        const hC = Math.abs(candles[i].high - candles[i - 1].close);
        const lC = Math.abs(candles[i].low - candles[i - 1].close);
        trueRanges[i] = Math.max(hL, hC, lC);
    }

    let trSum = 0;
    for (let i = 1; i <= period; i++) {
        trSum += trueRanges[i];
    }
    atrArray[period] = trSum / period;

    // Wilder baseline smoothing logic tracking across historical candlestick layers
    for (let i = period + 1; i < candles.length; i++) {
        atrArray[i] = ((atrArray[i - 1] * (period - 1)) + trueRanges[i]) / period;
    }

    return atrArray;
}

/* ===========================
   MOMENTUM & TREND ENGINE
=========================== */

/**
 * Quantifies localized historical trend metrics and direction forces.
 */
function evaluateMomentumAndTrend(data, ema9, ema21) {
    const idx = data.length - 1;
    
    // Momentum calculation derived over traditional 10 candle window logic
    const currentMomentum = data[idx] - data[idx - 10];
    const momentumText = currentMomentum > 0 ? "BULLISH ACCELERATION" : "BEARISH ACCELERATION";

    // Absolute price slope movement calculation matching global market layers
    const structuralSlope = data[idx] - data[idx - 21];
    let trendDirection = "CONSOLIDATION";
    
    if (data[idx] > ema21[idx] && ema9[idx] > ema21[idx] && structuralSlope > 0) {
        trendDirection = "STRONG UPTREND";
    } else if (data[idx] < ema21[idx] && ema9[idx] < ema21[idx] && structuralSlope < 0) {
        trendDirection = "STRONG DOWNTREND";
    }

    // Evaluate Trend Strength dynamically checking index volatility spreads
    let strengthScore = "WEAK";
    const absoluteSpread = Math.abs(ema9[idx] - ema21[idx]) / data[idx] * 10000; // Normalized Pips distance mapping
    
    if (absoluteSpread > 15) strengthScore = "STRONG";
    else if (absoluteSpread > 5) strengthScore = "MODERATE";

    return { momentumText, trendDirection, strengthScore };
}

/* ===========================
   SUPPORT & RESISTANCE ENGINE (PIVOT + BREAKOUT MATRIX)
=========================== */

/**
 * Computes Dynamic Structural Levels, Swing Peaks, and real breakout events locally.
 */
function calculateSupportResistance(candles) {
    const idx = candles.length - 1;
    const lookback = 30; // Local window scanning framework
    
    let swingHighs = [];
    let swingLows = [];

    // Scan timeline tracking swing points matching market pivot requirements
    for (let i = candles.length - lookback; i < candles.length - 2; i++) {
        if (candles[i].high > candles[i - 1].high && candles[i].high > candles[i - 2].high &&
            candles[i].high > candles[i + 1].high && candles[i].high > candles[i + 2].high) {
            swingHighs.push(candles[i].high);
        }
        if (candles[i].low < candles[i - 1].low && candles[i].low < candles[i - 2].low &&
            candles[i].low < candles[i + 1].low && candles[i].low < candles[i + 2].low) {
            swingLows.push(candles[i].low);
        }
    }

    // Fallback logic when strict nested price points aren't captured cleanly
    const dynamicResistance = swingHighs.length > 0 ? Math.max(...swingHighs) : Math.max(...candles.slice(-15).map(c => c.high));
    const dynamicSupport = swingLows.length > 0 ? Math.min(...swingLows) : Math.min(...candles.slice(-15).map(c => c.low));

    // Evaluate Breakout Events explicitly checking current candle boundary closes
    let breakoutStatus = "NO BREAKOUT";
    const activeClose = candles[idx].close;
    
    if (activeClose > dynamicResistance) {
        breakoutStatus = "BULLISH BREAKOUT DETECTED";
    } else if (activeClose < dynamicSupport) {
        breakoutStatus = "BEARISH BREAKOUT DETECTED";
    }

    return { dynamicSupport, dynamicResistance, breakoutStatus };
}/* =========================================================
   AI FOREX SIGNAL PRO
   SCRIPT.JS - PART 3/4 (Probability & AI Decision Engine)
========================================================= */

/* ===========================
   PROBABILITY ENGINE
=========================== */

/**
 * Computes probability distributions for the upcoming candle based on historical data.
 * @param {Array<Object>} candles - Candlestick OHLC dataset array.
 * @param {number} rsiValue - Current calculated RSI index.
 * @param {number} histogramValue - Current MACD histogram divergence level.
 * @returns {Object} Probability metrics: bullishChance, bearishChance, and nextCandleText.
 */
function calculateProbabilityMatrix(candles, rsiValue, histogramValue) {
    let bullishWeight = 0;
    let bearishWeight = 0;

    // Lookback scanning validation over the last 50 candles to find historical trends
    const scanDepth = Math.min(50, candles.length);
    let historicalBullishCandles = 0;

    for (let i = candles.length - scanDepth; i < candles.length; i++) {
        if (candles[i].close > candles[i].open) {
            historicalBullishCandles++;
        }
    }

    // Baseline probabilities derived strictly from structural asset momentum distribution
    const structuralBase = historicalBullishCandles / scanDepth;
    bullishWeight += structuralBase * 40;
    bearishWeight += (1 - structuralBase) * 40;

    // RSI mathematical overlay rules (Wilder parameters)
    if (rsiValue < 30) {
        // Highly oversold asset territory increases upward reversal probability
        bullishWeight += (30 - rsiValue) * 1.5;
    } else if (rsiValue > 70) {
        // Overbought territory shifts structural distribution downwards
        bearishWeight += (rsiValue - 70) * 1.5;
    } else {
        // Internal tracking bias depending on midpoint boundaries
        if (rsiValue > 50) bullishWeight += (rsiValue - 50) * 0.5;
        else bearishWeight += (50 - rsiValue) * 0.5;
    }

    // MACD convergence vector additions
    if (histogramValue > 0) bullishWeight += 10;
    else bearishWeight += 10;

    // Normalize values into strict percentage scale
    const totalWeight = bullishWeight + bearishWeight;
    const bullishChance = Math.round((bullishWeight / totalWeight) * 100);
    const bearishChance = 100 - bullishChance;

    // Probability-based Next Candle Directional Forecast
    let nextCandleText = "CONSOLIDATION RISK (WAIT)";
    if (Math.abs(bullishChance - bearishChance) >= 8) {
        nextCandleText = bullishChance > bearishChance 
            ? `PROBABLE GREEN CANDLE (~${bullishChance}% bias)` 
            : `PROBABLE RED CANDLE (~${bearishChance}% bias)`;
    }

    return { bullishChance, bearishChance, nextCandleText };
}

/* ===========================
   AI DECISION ENGINE
=========================== */

/**
 * Runs structural technical matrix evaluation to process trade decisions.
 * Implements strict requirement allocation scoring maxing out at exactly 100 points.
 */
function runAIDecisionEngine() {
    const candles = app.candles;
    const idx = candles.length - 1;

    // Array safety validation checklist to ensure complete historical indicator processing
    if (candles.length < SETTINGS.outputSize) {
        console.warn("[AI Engine Warning] Insufficient data structures to process mathematical matrix.");
        return;
    }

    // Extract underlying historical close prices data stream
    const closePrices = candles.map(c => c.close);

    // Compute indicators using local Part 2 engines
    const ema9Values = calculateEMA(closePrices, SETTINGS.emaFast);
    const ema21Values = calculateEMA(closePrices, SETTINGS.emaSlow);
    const rsiValues = calculateRSI(closePrices, SETTINGS.rsiPeriod);
    const macdData = calculateMACD(closePrices);
    const atrValues = calculateATR(candles, SETTINGS.atrPeriod);

    // Structural metrics variables
    const curClose = candles[idx].close;
    const curEma9 = ema9Values[idx];
    const curEma21 = ema21Values[idx];
    const curRsi = rsiValues[idx];
    const curMacdHist = macdData.histogram[idx];
    const curMacdLine = macdData.macdLine[idx];
    const curSignalLine = macdData.signalLine[idx];
    const curAtr = atrValues[idx];

    // Compute auxiliary tracking trend and validation boundaries
    const trendAnalysis = evaluateMomentumAndTrend(closePrices, ema9Values, ema21Values);
    const structureAnalysis = calculateSupportResistance(candles);

    // Weighted Allocation Tracking Variables
    let buyPoints = 0;
    let sellPoints = 0;
    let reasons = [];

    // 1. EMA CROSSOVER WEIGHT STRATEGY (Max Points Allocation = 20)
    if (curEma9 > curEma21) {
        buyPoints += 20;
        if (ema9Values[idx - 1] <= ema21Values[idx - 1]) {
            reasons.push("✔ EMA Golden Cross newly formed (Strong Bullish)");
        } else {
            reasons.push("✔ Price supported above EMA 9/21 bullish structure");
        }
    } else {
        sellPoints += 20;
        if (ema9Values[idx - 1] >= ema21Values[idx - 1]) {
            reasons.push("✔ EMA Death Cross newly formed (Strong Bearish)");
        } else {
            reasons.push("✔ Price suppressed below EMA 9/21 bearish structure");
        }
    }

    // 2. MACD CROSSOVER STRATEGY (Max Points Allocation = 20)
    if (curMacdHist > 0) {
        buyPoints += 20;
        reasons.push(curMacdLine > curSignalLine && macdData.macdLine[idx - 1] <= macdData.signalLine[idx - 1]
            ? "✔ MACD Bullish Signal Line Crossover verified"
            : "✔ MACD Histogram expanding positively above baseline");
    } else {
        sellPoints += 20;
        reasons.push(curMacdLine < curSignalLine && macdData.macdLine[idx - 1] >= macdData.signalLine[idx - 1]
            ? "✔ MACD Bearish Signal Line Crossover verified"
            : "✔ MACD Histogram expanding negatively below baseline");
    }

    // 3. RSI THRESHOLD MATRIX STRATEGY (Max Points Allocation = 20)
    if (curRsi < 30) {
        buyPoints += 20;
        reasons.push(`✔ RSI deep in Oversold territory (${curRsi.toFixed(2)}) — Buy accumulation`);
    } else if (curRsi > 70) {
        sellPoints += 20;
        reasons.push(`✔ RSI deep in Overbought territory (${curRsi.toFixed(2)}) — Sell distribution`);
    } else if (curRsi >= 50) {
        buyPoints += 15;
        reasons.push(`✔ RSI holding over 50 baseline (${curRsi.toFixed(2)}) favoring upward momentum`);
    } else {
        sellPoints += 15;
        reasons.push(`✔ RSI holding under 50 baseline (${curRsi.toFixed(2)}) favoring downward momentum`);
    }

    // 4. MOMENTUM CONFIGURATION ACTION STRATEGY (Max Points Allocation = 15)
    if (trendAnalysis.momentumText === "BULLISH ACCELERATION") {
        buyPoints += 15;
        reasons.push("✔ Rate of Change (ROC) confirms sustained structural buying pressure");
    } else {
        sellPoints += 15;
        reasons.push("✔ Rate of Change (ROC) confirms sustained structural selling pressure");
    }

    // 5. TREND ALIGNMENT WEIGHT STRATEGY (Max Points Allocation = 15)
    if (trendAnalysis.trendDirection === "STRONG UPTREND") {
        buyPoints += 15;
        reasons.push(`✔ Trend configuration verified as UPTREND (${trendAnalysis.strengthScore} validation)`);
    } else if (trendAnalysis.trendDirection === "STRONG DOWNTREND") {
        sellPoints += 15;
        reasons.push(`✔ Trend configuration verified as DOWNTREND (${trendAnalysis.strengthScore} validation)`);
    } else {
        reasons.push("⚠ High consolidation risk; moving averages trading flat");
    }

    // 6. SUPPORT / RESISTANCE & BREAKOUT STRATEGY (Max Points Allocation = 10)
    if (structureAnalysis.breakoutStatus === "BULLISH BREAKOUT DETECTED") {
        buyPoints += 10;
        reasons.push("✔ Breakthrough validation: Price closed above dynamic structural resistance");
    } else if (structureAnalysis.breakoutStatus === "BEARISH BREAKOUT DETECTED") {
        sellPoints += 10;
        reasons.push("✔ Breakthrough validation: Price closed below dynamic structural support");
    } else {
        // Measure proximity bounds safely to compile context notifications
        const distanceToResistance = ((structureAnalysis.dynamicResistance - curClose) / curClose) * 100;
        const distanceToSupport = ((curClose - structureAnalysis.dynamicSupport) / curClose) * 100;
        
        if (distanceToSupport < 0.05) {
            buyPoints += 8;
            reasons.push("✔ Price currently bouncing off structural dynamic support area");
        } else if (distanceToResistance < 0.05) {
            sellPoints += 8;
            reasons.push("✔ Price currently finding resistance near major local peak area");
        } else {
            reasons.push("✔ Price remains trapped inside structural horizontal consolidation channel");
        }
    }

    // Evaluate final configuration values safely
    const totalScoreMetric = buyPoints + sellPoints;
    const finalConfidence = Math.max(buyPoints, sellPoints);
    
    // Assign overall application execution commands based on quantitative point spread thresholds
    let calculatedExecution = "WAIT";
    if (finalConfidence >= 65) {
        calculatedExecution = buyPoints > sellPoints ? "BUY" : "SELL";
    }

    // Integrate with probability matrix module parameters
    const probabilitySet = calculateProbabilityMatrix(candles, curRsi, curMacdHist);

    // Save final compiled quantitative output state safely to master state wrapper object
    app.signal = calculatedExecution;
    app.confidence = Math.round((finalConfidence / totalScoreMetric) * 100);
    app.bullishChance = probabilitySet.bullishChance;
    app.bearishChance = probabilitySet.bearishChance;

    // Export structural analytics payload globally to power Part 4 rendering operations
    app.computedMetrics = {
        livePrice: curClose.toFixed(5),
        trend: trendAnalysis.trendDirection,
        strength: trendAnalysis.strengthScore,
        momentum: trendAnalysis.momentumText,
        support: structureAnalysis.dynamicSupport.toFixed(5),
        resistance: structureAnalysis.dynamicResistance.toFixed(5),
        ema9: curEma9.toFixed(5),
        ema21: curEma21.toFixed(5),
        rsi: curRsi.toFixed(2),
        macd: `${curMacdLine.toFixed(5)} / ${curSignalLine.toFixed(5)}`,
        atr: curAtr.toFixed(5),
        scoreDisplay: `${buyPoints}B / ${sellPoints}S`,
        reasons: reasons,
        predictionText: probabilitySet.nextCandleText
    };
}/* =========================================================
   AI FOREX SIGNAL PRO
   SCRIPT.JS - PART 4/4 (UI, History, Scanner & Timer)
========================================================= */

/* ===========================
   UI UPDATE ENGINE
=========================== */

/**
 * Renders the processed metrics, signal cards, and indicator panels into the DOM.
 */
function updateDashboardUI() {
    const data = app.computedMetrics;
    if (!data) return;

    // 1. Core Live Price & Main Metrics
    if (livePrice) livePrice.innerText = data.livePrice;
    if (confidence) confidence.innerText = `${app.confidence}%`;
    if (bullChance) bullChance.innerText = `${app.bullishChance}%`;
    if (bearChance) bearChance.innerText = `${app.bearishChance}%`;
    if (prediction) prediction.innerText = data.predictionText;

    // 2. Dynamic Component Indicator Styling Rules
    if (signalStatus) {
        signalStatus.innerText = app.signal;
        signalStatus.className = ""; // Wipe previous classes clean to avoid rendering overlap

        if (app.signal === "BUY") {
            signalStatus.classList.add("buy-indicator");
        } else if (app.signal === "SELL") {
            signalStatus.classList.add("sell-indicator");
        } else {
            signalStatus.classList.add("wait-indicator");
        }
    }

    // 3. Technical Analysis Overview & Details Grid
    if (trend) {
        trend.innerText = data.trend;
        trend.style.color = data.trend.includes("UPTREND") ? "#00ff88" : data.trend.includes("DOWNTREND") ? "#ff3b3b" : "#ffd43b";
    }
    if (strength) strength.innerText = data.strength;
    if (momentum) momentum.innerText = data.momentum;
    if (support) support.innerText = data.support;
    if (resistance) resistance.innerText = data.resistance;
    if (ema9) ema9.innerText = data.ema9;
    if (ema21) ema21.innerText = data.ema21;
    if (rsi) rsi.innerText = data.rsi;
    if (macd) macd.innerText = data.macd;
    if (atr) atr.innerText = data.atr;
    if (score) score.innerText = data.scoreDisplay;

    // 4. Clean Reason Panel Injection
    if (reasonList) {
        reasonList.innerHTML = ""; // Clear out previous strings safely
        data.reasons.forEach(textMsg => {
            const li = document.createElement("li");
            li.innerText = textMsg;
            reasonList.appendChild(li);
        });
    }
}

/* ===========================
   HISTORY MANAGER
=========================== */

/**
 * Registers newly processed analysis entries into a historical tracking ring.
 */
function recordSignalToHistory() {
    const data = app.computedMetrics;
    if (!data) return;

    const currentTimestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    const entryPayload = {
        time: currentTimestamp,
        pair: app.currentPair,
        signal: app.signal,
        price: data.livePrice,
        confidence: `${app.confidence}%`
    };

    // Prepend into chronological tracker array and cap the maximum depth length
    app.history.unshift(entryPayload);
    if (app.history.length > SETTINGS.historyLimit) {
        app.history.pop();
    }

    renderHistoryTable();
}

/**
 * Builds table rows directly for the historical ledger.
 */
function renderHistoryTable() {
    if (!historyBody) return;
    historyBody.innerHTML = "";

    app.history.forEach(row => {
        const tr = document.createElement("tr");
        
        let signalStyleColor = "#ffc107"; // Wait fallback yellow tint
        if (row.signal === "BUY") signalStyleColor = "#00ff88";
        if (row.signal === "SELL") signalStyleColor = "#ff3b3b";

        tr.innerHTML = `
            <td>${row.time}</td>
            <td><strong>${row.pair}</strong></td>
            <td style="color: ${signalStyleColor}; font-weight: bold;">${row.signal}</td>
            <td>${row.price}</td>
            <td>${row.confidence}</td>
        `;
        historyBody.appendChild(tr);
    });
}

/* ===========================
   MULTI-PAIR SCANNER ENGINE
/* =========================== */

/**
 * Scans all structural system pairs sequentially using the localized algorithmic mathematical pipes.
 */
async function scanAllPairs() {
    if (!scanBtn) return;
    scanBtn.innerText = "Scanning Assets...";
    scanBtn.disabled = true;

    let targetedBestPair = "N/A";
    let targetedBestSignal = "WAIT";
    let peakConfidenceTracker = 0;

    // Loop through the currency list array mapping real data states
    for (const token of PAIRS) {
        try {
            // Read or fetch raw metrics
            const candles = await fetchMarketData(token);
            if (candles.length < SETTINGS.outputSize) continue;

            const closePrices = candles.map(c => c.close);
            const ema9Values = calculateEMA(closePrices, SETTINGS.emaFast);
            const ema21Values = calculateEMA(closePrices, SETTINGS.emaSlow);
            const rsiValues = calculateRSI(closePrices, SETTINGS.rsiPeriod);
            const macdData = calculateMACD(closePrices);

            let buyPoints = 0;
            let sellPoints = 0;
            const idx = candles.length - 1;

            if (ema9Values[idx] > ema21Values[idx]) buyPoints += 20; else sellPoints += 20;
            if (macdData.histogram[idx] > 0) buyPoints += 20; else sellPoints += 20;
            if (rsiValues[idx] < 30) buyPoints += 20; else if (rsiValues[idx] > 70) sellPoints += 20;

            const finalConfidenceScore = Math.max(buyPoints, sellPoints);
            const totalScoreMetric = buyPoints + sellPoints;
            const computedConfidencePercentage = Math.round((finalConfidenceScore / totalScoreMetric) * 100);

            // Filter configuration to find the highest certainty trading pipeline setup
            if (computedConfidencePercentage > peakConfidenceTracker && finalConfidenceScore >= 40) {
                peakConfidenceTracker = computedConfidencePercentage;
                targetedBestPair = token;
                targetedBestSignal = buyPoints > sellPoints ? "BUY" : "SELL";
            }
        } catch (err) {
            console.error(`[Scanner Skip Target] Skipping ${token}:`, err.message);
        }
    }

    // Print calculated configurations safely out to the designated scanner boxes
    if (bestPair) bestPair.innerText = targetedBestPair;
    if (bestSignal) {
        bestSignal.innerText = targetedBestSignal;
        bestSignal.style.color = targetedBestSignal === "BUY" ? "#00ff88" : targetedBestSignal === "SELL" ? "#ff3b3b" : "#ffc107";
    }
    if (scannerScore) scannerScore.innerText = peakConfidenceTracker > 0 ? `${peakConfidenceTracker}% Certainty` : "0% Accuracy";

    scanBtn.innerText = "Scan Market Now";
    scanBtn.disabled = false;
}

/* ===========================
   COUNTDOWN TIMER SYSTEM
=========================== */
let dynamicClockTracker = null;

/**
 * Calculates a precise synchronized microsecond system to align data sync processing directly onto the 1-minute candle boundaries.
 */
function launchCandleClockSync() {
    if (dynamicClockTracker) clearInterval(dynamicClockTracker);

    const stepTick = () => {
        const timestampNow = new Date();
        const secondsElapsed = timestampNow.getSeconds();
        const remainingSeconds = 60 - secondsElapsed;

        if (timer) {
            timer.innerText = `${remainingSeconds}s`;
        }

        // Trigger an automatic data fetch exact at the turn of the new candle clock boundary
        if (remainingSeconds === 60) {
            loadMarketData();
        }
    };

    stepTick();
    dynamicClockTracker = setInterval(stepTick, 1000);
}

/**
 * Real-time dynamic network visibility monitoring flags
 */
function updateConnectivityMonitor(statusText, colorHex) {
    if (marketStatus) {
        marketStatus.innerText = statusText;
        marketStatus.style.color = colorHex;
    }
}

window.addEventListener("online", () => updateConnectivityMonitor("ONLINE", "#00ff88"));
window.addEventListener("offline", () => updateConnectivityMonitor("OFFLINE", "#ff3b3b"));

/* ===========================
   INTERCEPT OVERRIDE INJECTOR
=========================== */

// Explicitly bind the analytical calculations to the pipeline hook configured in Part 1
runIndicatorPipeline = function() {
    runAIDecisionEngine();
    updateDashboardUI();
    recordSignalToHistory();
};

/* ===========================
   CORE APPLICATION INITIALIZATION BOOT
=========================== */
window.addEventListener("DOMContentLoaded", () => {
    // Initial verification check to track asset connectivity states
    if (navigator.onLine) {
        updateConnectivityMonitor("ONLINE", "#00ff88");
    } else {
        updateConnectivityMonitor("OFFLINE", "#ff3b3b");
    }

    // Launch master synchronization systems
    launchCandleClockSync();
    loadMarketData();
});
