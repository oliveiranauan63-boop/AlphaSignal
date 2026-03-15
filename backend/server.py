from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path
from typing import List, Optional, Dict, Any
import secrets
import random
import time

from collections import Counter
import asyncio
# IA removida — análise 100% estatística

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Configuration
APP_USER = os.environ.get('APP_USER', 'admin')
APP_PASSWORD = os.environ.get('APP_PASSWORD', 'admin')


app = FastAPI(title="AlphaSignal API")
api_router = APIRouter(prefix="/api")
security = HTTPBasic()

# In-memory storage
game_history: List[Dict[str, Any]] = []
stats = {"wins": 0, "losses": 0, "total_signals": 0}
pattern_weights: Dict[str, float] = {}
logs: List[Dict[str, Any]] = []
current_signal: Optional[Dict[str, Any]] = None
active_strategy = "consensus"
min_probability = 60
auto_select = True  # auto-seleção de estratégia ativa

# Placar por estratégia para auto-seleção
strategy_stats: Dict[str, Dict] = {
    "adaptive":  {"wins": 0, "losses": 0, "total": 0},
    "pressure":  {"wins": 0, "losses": 0, "total": 0},
    "consensus": {"wins": 0, "losses": 0, "total": 0},
}
last_signal_strategy: Optional[str] = None  # qual estratégia gerou o sinal atual
user_triggers: List[Dict[str, Any]] = []  # gatilhos cadastrados pelo usuário
cooldown_results: int = 0  # resultados recebidos desde último win/loss (cooldown)
last_activity: float = time.time()  # timestamp da última atividade
session_token: str = str(int(time.time()))  # muda a cada reconexão (historico)
AUTO_RESET_MINUTES: int = 30  # reseta após X minutos sem uso
# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Models
















# Auth
def verify_credentials(credentials: HTTPBasicCredentials = Depends(security)):
    correct_username = secrets.compare_digest(credentials.username, APP_USER)
    correct_password = secrets.compare_digest(credentials.password, APP_PASSWORD)
    if not (correct_username and correct_password):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    return credentials.username

# Analysis Engine
class AnalysisEngine:
    @staticmethod
    def get_sequence_string(history: List[Dict], length: int = 5) -> str:
        if len(history) < length:
            return ""
        recent = history[-length:]
        return " ".join([r.get("winner", "")[0] if r.get("winner") else "" for r in recent])
    
    @staticmethod
    def calculate_percentages(history: List[Dict]) -> Dict[str, float]:
        if not history:
            return {"Player": 0, "Banker": 0, "Tie": 0}
        
        counter = Counter([r.get("winner", "") for r in history])
        total = len(history)
        return {
            "Player": round((counter.get("Player", 0) / total) * 100, 1),
            "Banker": round((counter.get("Banker", 0) / total) * 100, 1),
            "Tie": round((counter.get("Tie", 0) / total) * 100, 1)
        }
    
    @staticmethod
    def detect_patterns(history: List[Dict], pattern_length: int = 3) -> Dict[str, Dict]:
        if len(history) < pattern_length + 1:
            return {}
        patterns = {}
        for i in range(len(history) - pattern_length):
            pattern = " ".join([h.get("winner", "")[0] for h in history[i:i+pattern_length]])
            next_result = history[i + pattern_length].get("winner", "")[0]
            if pattern not in patterns:
                patterns[pattern] = {"P": 0, "B": 0, "T": 0, "total": 0}
            patterns[pattern][next_result] = patterns[pattern].get(next_result, 0) + 1
            patterns[pattern]["total"] += 1
        result = {}
        for pattern, counts in patterns.items():
            if counts["total"] >= 3:
                player_pct = round((counts["P"] / counts["total"]) * 100, 1)
                banker_pct = round((counts["B"] / counts["total"]) * 100, 1)
                tie_pct = round((counts["T"] / counts["total"]) * 100, 1)
                result[pattern] = {
                    "Player": player_pct,
                    "Banker": banker_pct,
                    "Tie": tie_pct,
                    "count": counts["total"]
                }
        
        return result
    
    @staticmethod
    def detect_streaks(history: List[Dict]) -> Dict[str, Any]:
        if len(history) < 3:
            return {"current_streak": None, "length": 0}
        
        current_winner = history[-1].get("winner", "")
        streak_length = 1
        
        for i in range(len(history) - 2, -1, -1):
            if history[i].get("winner", "") == current_winner:
                streak_length += 1
            else:
                break
        
        return {
            "current_streak": current_winner,
            "length": streak_length,
            "reversal_probability": min(95, 50 + (streak_length * 5))
        }
    
    @staticmethod
    def monte_carlo_simulation(history: List[Dict], simulations: int = 5000) -> Dict[str, float]:
        if len(history) < 10:
            return {"Player": 33.3, "Banker": 33.3, "Tie": 33.3}
        
        percentages = AnalysisEngine.calculate_percentages(history[-50:])
        results = {"Player": 0, "Banker": 0, "Tie": 0}
        
        for _ in range(simulations):
            rand = random.random() * 100
            if rand < percentages["Player"]:
                results["Player"] += 1
            elif rand < percentages["Player"] + percentages["Banker"]:
                results["Banker"] += 1
            else:
                results["Tie"] += 1
        
        return {
            "Player": round((results["Player"] / simulations) * 100, 1),
            "Banker": round((results["Banker"] / simulations) * 100, 1),
            "Tie": round((results["Tie"] / simulations) * 100, 1)
        }
    
    @staticmethod
    def detect_drift(history: List[Dict]) -> Dict[str, Any]:
        if len(history) < 50:
            return {"drift_detected": False, "message": "Dados insuficientes"}
        
        recent_30 = AnalysisEngine.calculate_percentages(history[-30:])
        full_150 = AnalysisEngine.calculate_percentages(history[-150:])
        
        player_diff = abs(recent_30["Player"] - full_150["Player"])
        banker_diff = abs(recent_30["Banker"] - full_150["Banker"])
        
        drift_detected = player_diff > 10 or banker_diff > 10
        
        return {
            "drift_detected": drift_detected,
            "recent_30": recent_30,
            "full_150": full_150,
            "player_diff": round(player_diff, 1),
            "banker_diff": round(banker_diff, 1),
            "message": "Drift da mesa detectado! Comportamento mudando." if drift_detected else "Mesa estável"
        }

# ── Estratégias ────────────────────────────────────────────────────────────────

def analyze_adaptive(history: List[Dict]) -> Dict[str, Any]:
    """
    Analisa o padrão dos últimos 3 resultados e verifica o que costuma vir depois.
    Só sinaliza se o padrão tiver ao menos 3 ocorrências no histórico.
    """
    patterns = AnalysisEngine.detect_patterns(history)
    current_pattern = AnalysisEngine.get_sequence_string(history, 3)

    if current_pattern not in patterns:
        return {
            "signal": None, "probability": 0,
            "reason": f"Padrão '{current_pattern}' ainda sem histórico suficiente",
            "strategy": "adaptive"
        }

    data = patterns[current_pattern]
    best = "Player" if data["Player"] > data["Banker"] else "Banker"
    probability = max(data["Player"], data["Banker"])

    return {
        "signal": best if probability >= min_probability else None,
        "probability": round(probability, 1),
        "reason": f"Padrão '{current_pattern}' → {best} {round(probability,1)}% ({data['count']} ocorrências)",
        "strategy": "adaptive",
        "pattern": current_pattern
    }


def analyze_pressure(history: List[Dict]) -> Dict[str, Any]:
    """
    Aguarda sequência de 4+ resultados iguais e aposta na reversão.
    Probabilidade de reversão sobe 5% por rodada extra na sequência.
    """
    streak = AnalysisEngine.detect_streaks(history)

    if streak["length"] < 4:
        return {
            "signal": None, "probability": 0,
            "reason": f"Sequência atual: {streak['current_streak']} x{streak['length']} (aguardando ≥ 4)",
            "strategy": "pressure"
        }

    opposite = "Banker" if streak["current_streak"] == "Player" else "Player"
    probability = streak["reversal_probability"]

    return {
        "signal": opposite if probability >= min_probability else None,
        "probability": probability,
        "reason": f"{streak['length']}x {streak['current_streak']} seguidos → reversão para {opposite} ({probability}%)",
        "strategy": "pressure",
        "streak_length": streak["length"]
    }


def analyze_consensus(history: List[Dict]) -> Dict[str, Any]:
    """
    Roda Adaptativo + Pressure + Tendência de curto prazo.
    - 2 de 3 concordam → sinal normal
    - 3 de 3 concordam → sinal FORTE (priority=True)
    Tie em alta (>10%) é avisado mas não bloqueia o sinal.
    """
    # Tendência curto prazo: últimos 20 resultados
    recent = history[-20:] if len(history) >= 20 else history
    pct = AnalysisEngine.calculate_percentages(recent)
    diff = abs(pct["Player"] - pct["Banker"])
    if diff >= 5:
        trend_signal = "Player" if pct["Player"] > pct["Banker"] else "Banker"
        trend_prob = max(pct["Player"], pct["Banker"])
    else:
        trend_signal = None
        trend_prob = 0

    trend = {
        "signal": trend_signal if trend_prob >= min_probability else None,
        "probability": round(trend_prob, 1),
        "strategy": "trend"
    }

    adaptive = analyze_adaptive(history)
    pressure = analyze_pressure(history)

    signals = [s["signal"] for s in [adaptive, pressure, trend] if s["signal"]]

    if len(signals) < 2:
        return {
            "signal": None, "probability": 0,
            "reason": "Consenso não atingido — estratégias divergem",
            "strategy": "consensus",
            "priority": False
        }

    counter = Counter(signals)
    best_signal, count = counter.most_common(1)[0]

    if count < 2:
        return {
            "signal": None, "probability": 0,
            "reason": "Consenso não atingido — estratégias divergem",
            "strategy": "consensus",
            "priority": False
        }

    agreeing = [s for s in [adaptive, pressure, trend] if s["signal"] == best_signal]
    avg_prob = round(sum(s["probability"] for s in agreeing) / len(agreeing), 1)
    priority = count == 3  # todas concordam

    tie_pct = AnalysisEngine.calculate_percentages(history[-30:]).get("Tie", 0)
    tie_warning = tie_pct >= 10

    reason = (
        f"{'⚡ SINAL FORTE — ' if priority else ''}Consenso {count}/3: {best_signal} "
        f"({avg_prob}%)"
        + (f" | ⚠️ Empate em alta ({tie_pct}%), cubra!" if tie_warning else "")
    )

    return {
        "signal": best_signal if avg_prob >= min_probability else None,
        "probability": avg_prob,
        "reason": reason,
        "strategy": "consensus",
        "agreeing_count": count,
        "priority": priority,
        "tie_warning": tie_warning
    }


STRATEGY_MAP = {
    "adaptive": analyze_adaptive,
    "pressure": analyze_pressure,
    "consensus": analyze_consensus,
}

# API Endpoints
@api_router.get("/")
async def root():
    return {"message": "AlphaSignal API v1.0"}

@api_router.post("/login")
async def login(request: Request):
    data = await request.json()
    if data.get("username") == APP_USER and data.get("password") == APP_PASSWORD:
        return {"success": True, "message": "Login bem sucedido"}
    raise HTTPException(status_code=401, detail="Credenciais inválidas")

@api_router.post("/historico")
async def receive_historico(request: Request):
    data = await request.json()
    global game_history, logs, current_signal, cooldown_results, last_activity, session_token
    last_activity = time.time()
    session_token = str(int(time.time()))  # novo token = frontend detecta reconexão e limpa sinal pendente
    
    game_history = []
    for r in data.get("resultados", []):
        game_history.append({
            "winner": r.get("winner", ""),
            "player": r.get("player", 0),
            "banker": r.get("banker", 0)
        })
    
    if len(game_history) > 150:
        game_history = game_history[-150:]

    # Reconexão da extensão — reseta sinal e cooldown
    current_signal = None
    cooldown_results = 0
    
    logs.append({
        "type": "info",
        "message": f"Histórico inicial recebido: {len(game_history)} resultados",
        "timestamp": "now"
    })
    
    analysis = await run_analysis()
    
    return {
        "success": True,
        "received": len(game_history),
        "analysis": analysis
    }

@api_router.post("/resultado")
async def receive_resultado(request: Request):
    data = await request.json()
    global game_history, logs, current_signal, last_activity
    last_activity = time.time()
    
    new_result = {
        "winner": data.get("winner", ""),
        "player": data.get("player", 0),
        "banker": data.get("banker", 0)
    }
    
    game_history.append(new_result)
    
    if len(game_history) > 150:
        game_history = game_history[-150:]
    
    logs.append({
        "type": "result",
        "message": f"Novo resultado: {new_result['winner']} (P:{new_result['player']} B:{new_result['banker']})",
        "timestamp": "now"
    })
    
    analysis = await run_analysis()
    
    return {
        "success": True,
        "total": len(game_history),
        "analysis": analysis
    }

def evaluate_triggers(history: List[Dict], triggers: List[Dict]) -> List[Dict]:
    """Avalia cada gatilho ativo no histórico e retorna stats + se está ativo agora."""
    if len(history) < 4:
        return []

    results = []
    # Sequência atual (últimos 3 resultados non-tie para comparar com padrão)
    recent = [r["winner"][0] for r in history if r["winner"] != "Tie"][-3:]
    current_seq = " ".join(recent).upper()

    for t in triggers:
        if not t.get("active", True):
            results.append({**t, "hits": 0, "total": 0, "rate": 0, "active_now": False})
            continue

        pattern = t["pattern"].strip().upper()
        signal = t["signal"]  # "Player" ou "Banker"
        pat_parts = pattern.split()
        pat_len = len(pat_parts)

        if pat_len < 1:
            continue

        # Conta ocorrências do padrão no histórico e quantas vezes o signal veio depois
        seq = [r["winner"][0].upper() for r in history if r["winner"] != "Tie"]
        hits = 0
        total = 0
        for i in range(len(seq) - pat_len):
            window = seq[i:i + pat_len]
            # Compara cada parte (P=Player, B=Banker, T=Tie)
            match = all(
                (p == "P" and w == "P") or (p == "B" and w == "B") or (p == "T" and w == "T")
                for p, w in zip(pat_parts, window)
            )
            if match:
                total += 1
                next_r = seq[i + pat_len] if i + pat_len < len(seq) else None
                if next_r and next_r == signal[0].upper():
                    hits += 1

        rate = round((hits / total) * 100, 1) if total > 0 else 0
        active_now = current_seq.endswith(pattern) if len(current_seq) >= len(pattern) else False

        results.append({
            **t,
            "hits": hits,
            "total": total,
            "rate": rate,
            "active_now": active_now,
        })

    return results


async def run_analysis():
    global current_signal, logs, last_signal_strategy

    if len(game_history) < 5:
        return {"signal": None, "reason": "Aguardando mais resultados"}

    # LOCK: sinal ativo não resolvido → não gera novo
    if current_signal is not None:
        logs.append({
            "type": "analysis",
            "message": "⏳ Aguardando resolução do sinal anterior...",
            "timestamp": "now"
        })
        if len(logs) > 100:
            logs[:] = logs[-100:]
        return {"signal": current_signal, "reason": "Sinal pendente"}

    # COOLDOWN: após win/loss, espera 1 resultado antes de gerar novo sinal
    global cooldown_results
    if cooldown_results > 0:
        cooldown_results -= 1
        logs.append({
            "type": "analysis",
            "message": f"⏸️ Cooldown — aguardando próximo resultado para analisar...",
            "timestamp": "now"
        })
        if len(logs) > 100:
            logs[:] = logs[-100:]
        return {"signal": None, "reason": "Cooldown"}

    strategy_func = STRATEGY_MAP.get(active_strategy, analyze_consensus)
    analysis = strategy_func(game_history)

    patterns = AnalysisEngine.detect_patterns(game_history)
    monte_carlo = AnalysisEngine.monte_carlo_simulation(game_history)
    drift = AnalysisEngine.detect_drift(game_history)
    percentages = AnalysisEngine.calculate_percentages(game_history)
    tie_warning = analysis.get("tie_warning", percentages.get("Tie", 0) >= 7)
    priority = analysis.get("priority", False)

    # Verifica gatilhos ativos com boa taxa — podem reforçar ou gerar sinal
    if not analysis.get("signal") and user_triggers:
        trigger_results = evaluate_triggers(game_history, user_triggers)
        for tr in trigger_results:
            if tr.get("active_now") and tr.get("rate", 0) >= min_probability and tr.get("total", 0) >= 5:
                analysis = {
                    "signal": tr["signal"],
                    "probability": tr["rate"],
                    "reason": f"Gatilho '{tr['pattern']}' → {tr['signal']} ({tr['rate']}% em {tr['total']} ocorrências)",
                    "strategy": "trigger",
                    "priority": tr["rate"] >= 75,
                }
                break

    if analysis.get("signal"):
        last_signal_strategy = analysis["strategy"]
        current_signal = {
            "id": f"signal_{int(time.time()*1000)}",
            "signal": analysis["signal"],
            "probability": analysis["probability"],
            "reason": analysis["reason"],
            "strategy": analysis["strategy"],
            "tie_warning": tie_warning,
            "priority": priority,
            "source": "Estatística"
        }
        logs.append({
            "type": "signal",
            "message": f"{'⚡ FORTE' if priority else 'SINAL'}: {analysis['signal']} ({analysis['probability']}%)",
            "timestamp": "now"
        })
    else:
        current_signal = None
        logs.append({
            "type": "analysis",
            "message": analysis["reason"],
            "timestamp": "now"
        })

    if len(logs) > 100:
        logs = logs[-100:]

    return {
        "analysis": analysis,
        "monte_carlo": monte_carlo,
        "drift": drift,
        "patterns": dict(list(patterns.items())[:10]),
        "percentages": percentages,
        "tie_warning": tie_warning,
        "priority": priority
    }

@api_router.get("/state")
async def get_state():
    global game_history, stats, logs, current_signal, cooldown_results
    global strategy_stats, last_signal_strategy, last_activity
    # Auto-reset se passou mais de AUTO_RESET_MINUTES sem atividade
    elapsed = (time.time() - last_activity) / 60
    if elapsed > AUTO_RESET_MINUTES and len(game_history) > 0:
        game_history.clear()
        logs.clear()
        stats.update({"wins": 0, "losses": 0, "total_signals": 0})
        current_signal = None
        cooldown_results = 0
        last_signal_strategy = None
        for k in strategy_stats:
            strategy_stats[k] = {"wins": 0, "losses": 0, "total": 0}
        logs.append({"type": "system", "message": f"🔄 Reset automático após {int(elapsed)}min de inatividade", "timestamp": "now"})

    percentages = AnalysisEngine.calculate_percentages(game_history)
    patterns = AnalysisEngine.detect_patterns(game_history)
    monte_carlo = AnalysisEngine.monte_carlo_simulation(game_history)
    drift = AnalysisEngine.detect_drift(game_history)
    
    trigger_results = evaluate_triggers(game_history, user_triggers)

    return {
        "history": game_history[-150:],
        "stats": stats,
        "logs": logs[-50:],
        "current_signal": current_signal,
        "active_strategy": active_strategy,
        "min_probability": min_probability,
        "auto_select": auto_select,
        "strategy_stats": strategy_stats,
        "percentages": percentages,
        "patterns": dict(list(patterns.items())[:10]),
        "monte_carlo": monte_carlo,
        "drift": drift,
        "tie_warning": percentages.get("Tie", 0) >= 7,
        "trigger_results": trigger_results,
        "session_token": session_token,
    }

@api_router.post("/strategy")
async def change_strategy(request: Request):
    data = await request.json()
    global active_strategy
    
    if data.get("strategy") not in STRATEGY_MAP:
        raise HTTPException(status_code=400, detail=f"Estratégia inválida.")
    
    global current_signal
    active_strategy = data.get("strategy")
    current_signal = None  # limpa sinal ao trocar estratégia
    logs.append({
        "type": "config",
        "message": f"Estratégia alterada para: {active_strategy}",
        "timestamp": "now"
    })
    return {"success": True, "strategy": active_strategy}

@api_router.post("/probability")
async def change_probability(request: Request):
    data = await request.json()
    global min_probability
    prob = data.get("min_probability", 60)
    if prob < 40 or prob > 90:
        raise HTTPException(status_code=400, detail="Probabilidade deve estar entre 40 e 90")
    
    min_probability = prob
    logs.append({
        "type": "config",
        "message": f"Probabilidade mínima alterada para: {min_probability}%",
        "timestamp": "now"
    })
    
    return {"success": True, "min_probability": min_probability}

@api_router.post("/signal/feedback")
async def signal_feedback(request: Request):
    data = await request.json()
    global stats, pattern_weights, active_strategy, strategy_stats, last_signal_strategy, current_signal
    current_signal = None  # libera o lock — sinal resolvido

    if data.get("result") == "win":
        stats["wins"] += 1
    else:
        stats["losses"] += 1
    stats["total_signals"] += 1

    # Atualiza placar da estratégia que gerou o sinal
    strat = last_signal_strategy or active_strategy
    if strat in strategy_stats:
        strategy_stats[strat]["total"] += 1
        if data.get("result") == "win":
            strategy_stats[strat]["wins"] += 1
        else:
            strategy_stats[strat]["losses"] += 1

    logs.append({
        "type": "feedback",
        "message": f"{'✅ VITÓRIA' if data.get('result') == 'win' else '❌ DERROTA'} ({strat})",
        "timestamp": "now"
    })

    # Auto-seleção: avalia a cada 8 sinais resolvidos
    if auto_select and stats["total_signals"] % 8 == 0:
        best = _pick_best_strategy()
        if best and best != active_strategy:
            old = active_strategy
            active_strategy = best
            logs.append({
                "type": "auto_select",
                "message": f"🔄 Auto-seleção: {old} → {best} ({_strategy_rate(best)}% de acerto recente)",
                "timestamp": "now"
            })
            logger.info(f"Auto-seleção: {old} → {best}")

    # Ativa cooldown: 2 resultados de pausa antes do próximo sinal
    cooldown_results = 2

    return {"success": True, "stats": stats, "strategy_stats": strategy_stats}


def _strategy_rate(strat: str) -> float:
    s = strategy_stats.get(strat, {})
    total = s.get("total", 0)
    if total == 0:
        return 0.0
    return round((s["wins"] / total) * 100, 1)


def _pick_best_strategy() -> Optional[str]:
    """Retorna a estratégia com maior taxa de acerto (mínimo 3 sinais pra contar)."""
    candidates = {
        k: _strategy_rate(k)
        for k, v in strategy_stats.items()
        if v["total"] >= 3
    }
    if not candidates:
        return None
    return max(candidates, key=candidates.get)

@api_router.post("/triggers")
async def save_triggers(request: Request):
    data = await request.json()
    """Recebe lista completa de gatilhos do frontend e salva."""
    global user_triggers
    user_triggers = data.get("triggers", [])
    return {"success": True, "count": len(user_triggers)}

@api_router.get("/triggers")
async def get_triggers():
    """Retorna gatilhos com stats calculadas."""
    results = evaluate_triggers(game_history, user_triggers)
    return {"triggers": results}

@api_router.post("/auto_select")
async def toggle_auto_select(request: Request):
    data = await request.json()
    global auto_select
    auto_select = data.get("enabled", True)
    logs.append({
        "type": "config",
        "message": f"Auto-seleção: {'ativada' if auto_select else 'desativada'}",
        "timestamp": "now"
    })
    return {"success": True, "auto_select": auto_select}

@api_router.post("/reset")
async def reset_stats():
    global stats, logs, strategy_stats, current_signal, cooldown_results

    stats = {"wins": 0, "losses": 0, "total_signals": 0}
    strategy_stats = {
        "adaptive":  {"wins": 0, "losses": 0, "total": 0},
        "pressure":  {"wins": 0, "losses": 0, "total": 0},
        "consensus": {"wins": 0, "losses": 0, "total": 0},
    }
    current_signal = None
    cooldown_results = 0
    logs.append({
        "type": "reset",
        "message": "Estatísticas resetadas",
        "timestamp": "now"
    })
    return {"success": True, "stats": stats}

@api_router.post("/analyze")
async def force_analyze():
    analysis = await run_analysis()
    return analysis

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    logger.info("AlphaSignal API iniciada")
    logger.info(f"Estratégia padrão: {active_strategy}")
    logger.info("Modo: análise estatística pura (sem IA externa)")
