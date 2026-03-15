import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "../App";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";
import {
  Zap,
  LogOut,
  RotateCcw,
  ExternalLink,
  Volume2,
  VolumeX,
  Activity,
  TrendingUp,
  AlertTriangle,
  Settings,
  ChevronRight,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Slider } from "../components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { ScrollArea } from "../components/ui/scroll-area";
import { Switch } from "../components/ui/switch";
import { Label } from "../components/ui/label";
import { Input } from "../components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Sound utilities
const playSound = (type) => {
  const audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);

  switch (type) {
    case "signal":
      oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
      oscillator.type = "sine";
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.3);
      break;
    case "win":
      oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime);
      oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.1);
      oscillator.frequency.setValueAtTime(783.99, audioContext.currentTime + 0.2);
      oscillator.type = "sine";
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.4);
      break;
    case "notification":
      oscillator.frequency.setValueAtTime(440, audioContext.currentTime);
      oscillator.type = "triangle";
      gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.15);
      break;
    default:
      break;
  }
};

// Components

// Grade sequencial igual ao Bac Bo real
const BigRoad = ({ history }) => {
  const ROWS = 6;

  if (history.length === 0) {
    return <p className="text-muted-foreground text-sm py-4">Aguardando resultados da extensão...</p>;
  }

  // Agrupa Ties consecutivos em uma única célula com contagem
  // Player e Banker ocupam célula individual
  const cells = [];
  history.forEach((result) => {
    if (result.winner === "Tie") {
      const last = cells[cells.length - 1];
      if (last && last.winner === "Tie") {
        last.count += 1; // acumula ties consecutivos
      } else {
        cells.push({ winner: "Tie", value: result.player, count: 1 });
      }
    } else {
      cells.push({
        winner: result.winner,
        value: result.winner === "Player" ? result.player : result.banker,
        count: 1,
      });
    }
  });

  // Grid sequencial: preenche coluna por coluna, 6 linhas
  const totalCols = Math.ceil(cells.length / ROWS);
  const grid = Array.from({ length: totalCols }, (_, c) =>
    cells.slice(c * ROWS, c * ROWS + ROWS)
  );

  const lastCellIdx = cells.length - 1;

  return (
    <div className="overflow-x-auto" data-testid="history-grid">
      <div className="inline-flex gap-px" style={{ background: "rgba(255,255,255,0.03)", borderRadius: 6, padding: 3 }}>
        {grid.map((col, colIdx) => (
          <div key={colIdx} className="flex flex-col gap-px">
            {Array.from({ length: ROWS }).map((_, rowIdx) => {
              const cell = col[rowIdx];
              const globalIdx = colIdx * ROWS + rowIdx;
              const isLatest = globalIdx === lastCellIdx;

              if (!cell) return <div key={rowIdx} style={{ width: 28, height: 28 }} />;

              const isPlayer = cell.winner === "Player";
              const isTie = cell.winner === "Tie";

              const bg = isTie ? "#a16207" : isPlayer ? "#1a56db" : "#e02424";
              const border = isTie ? "#eab308" : isPlayer ? "#76a9fa" : "#f98080";
              const glow = isTie ? "#eab308" : isPlayer ? "#76a9fa" : "#f98080";

              return (
                <div key={rowIdx} style={{ width: 28, height: 28 }}>
                  <div
                    title={`${cell.winner}: ${cell.value}${isTie && cell.count > 1 ? ` x${cell.count}` : ""}`}
                    style={{
                      width: 27, height: 27,
                      borderRadius: "50%",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontWeight: "bold", fontSize: 10, color: "#fff",
                      background: bg,
                      border: `1.5px solid ${border}`,
                      boxShadow: isLatest ? `0 0 6px ${glow}` : "none",
                    }}
                  >
                    {isTie ? (cell.count > 1 ? cell.count : cell.value) : cell.value}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

const StatCard = ({ label, value, color = "text-white" }) => (
  <div className="glass rounded p-3" data-testid={`stat-${label.toLowerCase()}`}>
    <p className="text-xs text-muted-foreground uppercase tracking-wider">{label}</p>
    <p className={`text-2xl font-mono font-bold ${color}`}>{value}</p>
  </div>
);

const SignalCard = ({ signal, onFeedback, soundEnabled, galeCount = 0 }) => {
  const prevSignalRef = useRef(null);

  useEffect(() => {
    if (signal && signal.id !== prevSignalRef.current && soundEnabled) {
      playSound("signal");
      prevSignalRef.current = signal.id;
    }
  }, [signal, soundEnabled]);

  if (!signal) {
    return (
      <div className="glass rounded-lg p-6 text-center" data-testid="no-signal">
        <Activity className="w-12 h-12 mx-auto text-muted-foreground mb-2" />
        <p className="text-muted-foreground">Aguardando sinal...</p>
      </div>
    );
  }

  const isPlayer = signal.signal === "Player";
  const bgClass = isPlayer ? "border-player/50" : "border-banker/50";
  const textClass = isPlayer ? "neon-player" : "neon-banker";
  const glowClass = isPlayer ? "glow-player" : "glow-banker";

  return (
    <div
      className={`glass rounded-lg p-6 border-2 ${bgClass} ${glowClass} animate-signal-pulse`}
      data-testid="signal-active"
    >
      <div className="text-center mb-4">
        <p className="text-xs text-muted-foreground uppercase mb-2">ENTRADA RECOMENDADA</p>
        {signal.priority && (
          <div className="inline-block bg-player/20 border border-player/50 text-player text-xs font-bold px-2 py-1 rounded mb-2 animate-pulse">
            ⚡ SINAL FORTE — 3/3 concordam
          </div>
        )}
        {galeCount > 0 && (
          <div className="inline-block bg-yellow-500/20 border border-yellow-500/50 text-yellow-400 text-xs font-bold px-2 py-1 rounded mb-2">
            ⚠️ G{galeCount} — GALE
          </div>
        )}
        <h2 className={`text-4xl font-heading font-bold uppercase ${textClass}`}>
          {signal.signal === "Player" ? "PLAYER" : "BANKER"}
        </h2>
        <p className="text-2xl font-mono mt-2">{signal.probability}%</p>
      </div>

      {signal.tie_warning && (
        <div className="bg-tie/10 border border-tie/30 rounded p-2 mb-4 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-tie" />
          <span className="text-tie text-sm">Cobrir empate recomendado</span>
        </div>
      )}

      <div className="text-xs text-muted-foreground mb-4">
        <p className="mb-1">Estratégia: {signal.strategy}</p>
        <p className="mb-1">Fonte: {signal.source}</p>
        <p>{signal.reason}</p>
      </div>

      {signal.gemini_insight && (
        <div className="text-xs bg-surface p-2 rounded mb-2">
          <span className="text-player">Gemini:</span> {signal.gemini_insight}
        </div>
      )}

      {signal.groq_insight && (
        <div className="text-xs bg-surface p-2 rounded mb-4">
          <span className="text-banker">Groq:</span> {signal.groq_insight}
        </div>
      )}

    </div>
  );
};

const PatternHeatmap = ({ patterns, triggerResults = [] }) => {
  const hasPatterns = patterns && Object.keys(patterns).length > 0;
  const hasTriggers = triggerResults.filter(t => t.active && t.total > 0).length > 0;

  if (!hasPatterns && !hasTriggers) {
    return (
      <div className="text-center text-muted-foreground py-8">
        Aguardando dados para análise de padrões...
      </div>
    );
  }

  const sortedPatterns = hasPatterns
    ? Object.entries(patterns)
        .sort((a, b) => Math.max(b[1].Player, b[1].Banker) - Math.max(a[1].Player, a[1].Banker))
        .slice(0, 8)
    : [];

  // Gatilhos ativos com dados — aparecem no topo com destaque
  const activeTriggers = triggerResults.filter(t => t.active);

  return (
    <div className="space-y-2" data-testid="heatmap">
      {/* Gatilhos do usuário com % */}
      {activeTriggers.length > 0 && (
        <div className="space-y-2 mb-3">
          <p className="text-xs text-muted-foreground uppercase tracking-wider">Seus Gatilhos</p>
          {activeTriggers.map((t) => {
            const isGood = t.rate >= 60;
            const isActiveNow = t.active_now;
            return (
              <div key={t.id} className={`glass rounded p-2 border ${isActiveNow ? "border-yellow-400/50" : "border-transparent"}`}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    {isActiveNow && <span className="text-yellow-400 text-xs font-bold animate-pulse">⚡</span>}
                    <span className="font-mono text-sm">{t.pattern}</span>
                    <span className="text-muted-foreground text-xs">→</span>
                    <span className={`text-sm font-medium ${t.signal === "Player" ? "text-player" : "text-banker"}`}>{t.signal}</span>
                  </div>
                  <span className={`text-sm font-mono ${isGood ? "text-green-400" : "text-banker"}`}>
                    {t.rate}%
                  </span>
                </div>
                <div className="h-2 bg-surface-highlight rounded overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${t.signal === "Player" ? "bg-player" : "bg-banker"}`}
                    style={{ width: `${t.rate}%` }}
                  />
                </div>
                <span className="text-xs text-muted-foreground">{t.total} ocorrências</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Padrões automáticos */}
      {sortedPatterns.length > 0 && (
        <>
          {activeTriggers.length > 0 && <p className="text-xs text-muted-foreground uppercase tracking-wider">Padrões Detectados</p>}
          {sortedPatterns.map(([pattern, data]) => {
            const maxValue = Math.max(data.Player, data.Banker);
            const winner = data.Player > data.Banker ? "Player" : "Banker";
            const barColor = winner === "Player" ? "bg-player" : "bg-banker";
            return (
              <div key={pattern} className="glass rounded p-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-sm">{pattern}</span>
                  <span className={`text-sm ${winner === "Player" ? "text-player" : "text-banker"}`}>
                    {winner} {maxValue}%
                  </span>
                </div>
                <div className="h-2 bg-surface-highlight rounded overflow-hidden">
                  <div className={`h-full ${barColor} transition-all duration-500`} style={{ width: `${maxValue}%` }} />
                </div>
                <div className="flex justify-between text-xs text-muted-foreground mt-1">
                  <span>Ocorrências: {data.count}</span>
                  <span>Empate: {data.Tie}%</span>
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
};

const StrategySelector = ({ active, onChange, strategyStats = {}, autoSelect = false }) => {
  const strategies = [
    { id: "adaptive", name: "Adaptativo", desc: "Mais sinais", tooltip: "Analisa o padrão dos últimos 3 resultados e verifica o que costuma vir depois. Gera mais sinais, ideal para mesas ativas." },
    { id: "pressure", name: "Pressure", desc: "Mais certeiro", tooltip: "Aguarda 4 ou mais resultados iguais seguidos e aposta na reversão. Sinais raros mas de alta confiança." },
    { id: "consensus", name: "Consenso ⚡", desc: "Equilíbrio ideal", tooltip: "Roda Adaptativo + Pressure + Tendência ao mesmo tempo. Só sinaliza quando 2 ou 3 concordam. Melhor relação sinal/assertividade." },
  ];

  const getRate = (id) => {
    const s = strategyStats[id];
    if (!s || s.total === 0) return null;
    return Math.round((s.wins / s.total) * 100);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-2" data-testid="strategy-select">
      {strategies.map((strategy) => {
        const rate = getRate(strategy.id);
        const isActive = active === strategy.id;
        return (
          <button
            key={strategy.id}
            onClick={() => onChange(strategy.id)}
            title={strategy.tooltip}
            className={`glass rounded p-3 text-left transition-all ${
              isActive
                ? "border-player glow-player border"
                : "border border-transparent hover:border-white/20"
            }`}
            data-testid={`strategy-${strategy.id}`}
          >
            <div className="flex items-center justify-between">
              <p className="font-medium text-sm">{strategy.name}</p>
              {autoSelect && isActive && (
                <span className="text-xs text-player">● auto</span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">{strategy.desc}</p>
            {rate !== null && (
              <p className={`text-xs font-mono mt-1 ${rate >= 60 ? "text-green-400" : rate >= 45 ? "text-yellow-400" : "text-banker"}`}>
                {rate}% acerto ({strategyStats[strategy.id].total} sinais)
              </p>
            )}
          </button>
        );
      })}
    </div>
  );
};

const LogItem = ({ log }) => {
  const typeColors = {
    signal: "text-player",
    result: "text-white",
    info: "text-muted-foreground",
    config: "text-tie",
    feedback: "text-green-400",
    analysis: "text-muted-foreground",
    reset: "text-banker",
  };

  return (
    <div className="flex items-start gap-2 py-1 border-b border-white/5 last:border-0">
      <ChevronRight className={`w-3 h-3 mt-1 ${typeColors[log.type] || "text-white"}`} />
      <p className={`text-xs ${typeColors[log.type] || "text-white"}`}>{log.message}</p>
    </div>
  );
};

const UserTriggers = ({ triggerResults = [], onSave }) => {
  const [triggers, setTriggers] = useState(() => {
    const saved = localStorage.getItem("alphasignal_triggers");
    return saved ? JSON.parse(saved) : [];
  });
  const [newPattern, setNewPattern] = useState("");
  const [newSignal, setNewSignal] = useState("Player");

  // Sincroniza com backend ao montar (backend reinicia zerado)
  useEffect(() => {
    const saved = localStorage.getItem("alphasignal_triggers");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.length > 0) onSave && onSave(parsed);
      } catch (e) {}
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Merge triggers locais com stats do backend
  const enriched = triggers.map((t) => {
    const result = triggerResults.find((r) => String(r.id) === String(t.id));
    return result ? { ...t, ...result } : t;
  });

  const syncBackend = (list) => {
    localStorage.setItem("alphasignal_triggers", JSON.stringify(list));
    onSave && onSave(list);
  };

  const addTrigger = () => {
    if (!newPattern.trim()) return;
    const trigger = { id: Date.now(), pattern: newPattern.toUpperCase().trim(), signal: newSignal, active: true };
    const next = [...triggers, trigger];
    setTriggers(next);
    syncBackend(next);
    setNewPattern("");
    toast.success("Gatilho adicionado!");
  };

  const toggleTrigger = (id) => {
    const next = triggers.map((t) => t.id === id ? { ...t, active: !t.active } : t);
    setTriggers(next);
    syncBackend(next);
  };

  const deleteTrigger = (id) => {
    const next = triggers.filter((t) => t.id !== id);
    setTriggers(next);
    syncBackend(next);
    toast.info("Gatilho removido");
  };

  return (
    <div className="space-y-4" data-testid="user-triggers">
      <p className="text-xs text-muted-foreground">
        Padrão: use <span className="font-mono text-white">P</span> = Player, <span className="font-mono text-white">B</span> = Banker, ex: <span className="font-mono text-white">B B B</span>
      </p>
      <div className="flex gap-2">
        <Input
          placeholder="Ex: B B B"
          value={newPattern}
          onChange={(e) => setNewPattern(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addTrigger()}
          className="bg-surface border-white/10 text-white font-mono"
          data-testid="trigger-pattern-input"
        />
        <Select value={newSignal} onValueChange={setNewSignal}>
          <SelectTrigger className="w-32 bg-surface border-white/10">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Player">Player</SelectItem>
            <SelectItem value="Banker">Banker</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={addTrigger} className="bg-player text-black font-bold px-4" data-testid="add-trigger-btn">
          +
        </Button>
      </div>

      <div className="space-y-2">
        {enriched.length === 0 ? (
          <p className="text-muted-foreground text-sm text-center py-4">Nenhum gatilho configurado</p>
        ) : (
          enriched.map((trigger) => {
            const hasStats = trigger.total > 0;
            const isGood = trigger.rate >= 60;
            const isActive = trigger.active_now && trigger.active;
            return (
              <div
                key={trigger.id}
                className={`glass rounded p-3 border transition-all ${
                  isActive
                    ? "border-yellow-400/60 bg-yellow-400/5"
                    : trigger.active ? "border-transparent" : "border-transparent opacity-50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 flex-wrap">
                    {isActive && <span className="text-yellow-400 text-xs font-bold animate-pulse">⚡ ATIVO</span>}
                    <span className="font-mono text-sm">{trigger.pattern}</span>
                    <span className="text-muted-foreground">→</span>
                    <span className={trigger.signal === "Player" ? "text-player font-medium" : "text-banker font-medium"}>
                      {trigger.signal}
                    </span>
                    {hasStats ? (
                      <span className={`text-xs font-mono px-1.5 py-0.5 rounded ${isGood ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-banker"}`}>
                        {trigger.rate}% ({trigger.total} ocorr.)
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">sem dados ainda</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Switch checked={trigger.active} onCheckedChange={() => toggleTrigger(trigger.id)} />
                    <Button variant="ghost" size="sm" onClick={() => deleteTrigger(trigger.id)} className="text-banker hover:text-banker/80">×</Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default function Dashboard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({
    history: [],
    stats: { wins: 0, losses: 0, total_signals: 0 },
    logs: [],
    current_signal: null,
    active_strategy: "consensus",
    min_probability: 60,
    auto_select: true,
    strategy_stats: {
      adaptive:  { wins: 0, losses: 0, total: 0 },
      pressure:  { wins: 0, losses: 0, total: 0 },
      consensus: { wins: 0, losses: 0, total: 0 },
    },
    percentages: { Player: 0, Banker: 0, Tie: 0 },
    patterns: {},
    monte_carlo: { Player: 33.3, Banker: 33.3, Tie: 33.3 },
    drift: { drift_detected: false, message: "" },
    tie_warning: false,
    trigger_results: [],
  });
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [localProbability, setLocalProbability] = useState(60);
  // Gale como ref (evita recriar fetchState a cada mudança)
  const [galeDisplay, setGaleDisplay] = useState(0); // só pra exibir no UI
  const galeRef = useRef(0);
  const pendingSignalRef = useRef(null);
  const resolvingRef = useRef(false);
  const sessionTokenRef = useRef(null); // detecta reconexão do backend // bloqueia novo sinal enquanto feedback está em voo
  const lastHistoryLenRef = useRef(0);
  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => { soundEnabledRef.current = soundEnabled; }, [soundEnabled]);

  const sendFeedback = useCallback(async (signalId, result) => {
    try {
      await axios.post(`${API}/signal/feedback`, { signal_id: signalId, result });
    } catch (e) {}
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/state`);
      // Renova timestamp da sessão a cada fetch bem-sucedido
      localStorage.setItem("alphasignal_auth_ts", Date.now().toString());
      const newState = response.data;

      // Detecta reconexão do backend (nova sessão via historico) → limpa sinal fantasma
      if (newState.session_token && sessionTokenRef.current && newState.session_token !== sessionTokenRef.current) {
        pendingSignalRef.current = null;
        resolvingRef.current = false;
        galeRef.current = 0;
        setGaleDisplay(0);
      }
      if (newState.session_token) sessionTokenRef.current = newState.session_token;

      const newLen = newState.history.length;
      const prevLen = lastHistoryLenRef.current;

      // Processa TODOS os resultados novos (não só o último)
      if (newLen > prevLen && pendingSignalRef.current) {
        const newResults = newState.history.slice(prevLen);

        for (const result of newResults) {
          if (!pendingSignalRef.current) break;
          const pending = pendingSignalRef.current;
          const acertou = result.winner === pending.signal || result.winner === "Tie";

          if (acertou) {
            const label = result.winner === "Tie"
              ? "🟡 EMPATE — contado como WIN"
              : galeRef.current === 0 ? "✅ WIN" : "✅ WIN no Gale";
            toast.success(label);
            if (soundEnabledRef.current) playSound("win");
            resolvingRef.current = true;
            pendingSignalRef.current = null;
            galeRef.current = 0;
            setGaleDisplay(0);
            newState.current_signal = null;
            lastHistoryLenRef.current = newLen;
            setState(newState);
            await sendFeedback(pending.id, "win");
            resolvingRef.current = false;
            return;
          } else if (galeRef.current < 1) {
            // Primeira derrota → G1
            galeRef.current = 1;
            setGaleDisplay(1);
            toast.warning("⚠️ G1 — entrada repetida");
          } else {
            // G1 perdeu → LOSS
            toast.error("❌ LOSS (G1 usado)");
            if (soundEnabledRef.current) playSound("notification");
            resolvingRef.current = true;
            pendingSignalRef.current = null;
            galeRef.current = 0;
            setGaleDisplay(0);
            newState.current_signal = null;
            lastHistoryLenRef.current = newLen;
            setState(newState);
            await sendFeedback(pending.id, "loss");
            resolvingRef.current = false;
            return;
          }
        }
      }

      // Só aceita sinal novo se não tiver nenhum pendente e não estiver resolvendo
      if (newState.current_signal && !pendingSignalRef.current && !resolvingRef.current) {
        pendingSignalRef.current = newState.current_signal;
        galeRef.current = 0;
        setGaleDisplay(0);
      }

      lastHistoryLenRef.current = newLen;
      setState(newState);
      if (loading) setLocalProbability(newState.min_probability);
    } catch (error) {
      console.error("Error fetching state:", error);
    } finally {
      setLoading(false);
    }
  }, [sendFeedback, loading]);

  useEffect(() => {
    fetchState();
    const interval = setInterval(fetchState, 500);
    return () => clearInterval(interval);
  }, [fetchState]);

  const handleStrategyChange = async (strategy) => {
    try {
      await axios.post(`${API}/strategy`, { strategy });
      // Limpa sinal pendente no frontend ao trocar estratégia
      pendingSignalRef.current = null;
      resolvingRef.current = false;
      galeRef.current = 0;
      setGaleDisplay(0);
      if (soundEnabled) playSound("notification");
      toast.success(`Estratégia alterada para ${strategy}`);
      fetchState();
    } catch (error) {
      toast.error("Erro ao alterar estratégia");
    }
  };

  // FIX 1: slider com estado local — atualiza visual imediato, envia ao backend só ao soltar
  const handleSaveTriggers = async (list) => {
    try {
      await axios.post(`${API}/triggers`, { triggers: list });
    } catch (e) {
      console.error("Erro ao sincronizar gatilhos:", e);
    }
  };

  const handleAutoSelect = async (enabled) => {    try {
      await axios.post(`${API}/auto_select`, { enabled });
      toast.info(enabled ? "Auto-seleção ativada" : "Auto-seleção desativada");
      fetchState();
    } catch (error) {
      toast.error("Erro ao alterar auto-seleção");
    }
  };

  const handleProbabilityChange = async (value) => {
    try {
      await axios.post(`${API}/probability`, { min_probability: value[0] });
      fetchState();
    } catch (error) {
      toast.error("Erro ao alterar probabilidade");
    }
  };

  const handleFeedback = async (signalId, result) => {
    try {
      await axios.post(`${API}/signal/feedback`, { signal_id: signalId, result });
      if (result === "win" && soundEnabled) {
        playSound("win");
      }
      toast.success(result === "win" ? "Vitória registrada!" : "Derrota registrada");
      pendingSignalRef.current = null;
      setGaleCount(0);
      fetchState();
    } catch (error) {
      toast.error("Erro ao registrar feedback");
    }
  };

  const handleReset = async () => {
    try {
      await axios.post(`${API}/reset`);
      if (soundEnabled) playSound("notification");
      toast.info("Estatísticas resetadas");
      fetchState();
    } catch (error) {
      toast.error("Erro ao resetar");
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const assertividade =
    state.stats.total_signals > 0
      ? Math.round((state.stats.wins / state.stats.total_signals) * 100)
      : 0;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#050505]">
        <div className="text-center">
          <Zap className="w-12 h-12 text-player animate-pulse mx-auto" />
          <p className="text-muted-foreground mt-4">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505]" data-testid="dashboard">
      {/* Header */}
      <header className="sticky top-0 z-50 glass border-b border-white/10 px-4 py-3">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <div className="flex items-center gap-2">
            <Zap className="w-6 h-6 text-player" />
            <h1 className="font-heading font-bold text-xl text-white">
              Alpha<span className="text-player">Signal</span>
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground hidden md:inline">
              Modo: <span className="text-player capitalize">{state.active_strategy}</span>
            </span>

            <a
              href="https://drive.google.com/file/d/1aUcGiA7QD0NZLBwn0_DQh1NMrKYqje1M/view?usp=sharing"
              target="_blank"
              rel="noopener noreferrer"
              title="Baixar extensão"
              className="text-xs text-muted-foreground hover:text-player transition-colors flex items-center gap-1 px-2 py-1 glass rounded"
            >
              <Zap className="w-3 h-3" />
              <span className="hidden md:inline">Extensão</span>
            </a>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="text-muted-foreground hover:text-white"
              data-testid="sound-toggle"
            >
              {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              className="text-muted-foreground hover:text-banker"
              data-testid="logout-btn"
            >
              <LogOut className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto p-4 space-y-4">
        {/* Drift Warning */}
        {state.drift?.drift_detected && (
          <div className="glass border border-tie/50 rounded-lg p-3 flex items-center gap-2 animate-fadeIn">
            <AlertTriangle className="w-5 h-5 text-tie" />
            <span className="text-tie text-sm">{state.drift.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Column - History & Stats */}
          <div className="lg:col-span-8 space-y-4">
            {/* History Grid */}
            <div className="glass rounded-lg p-4" data-testid="history-panel">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-heading font-semibold text-lg flex items-center gap-2">
                  <Activity className="w-5 h-5 text-player" />
                  Histórico ({state.history.length}/150)
                </h2>
              </div>
              
              <div className="overflow-x-auto py-1">
                <BigRoad history={state.history} />
              </div>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
              <StatCard label="Wins" value={state.stats.wins} color="text-green-400" />
              <StatCard label="Loss" value={state.stats.losses} color="text-banker" />
              <StatCard label="Assertividade" value={`${assertividade}%`} color="text-player" />
              <StatCard label="Player" value={`${state.percentages.Player}%`} color="text-player" />
              <StatCard label="Banker" value={`${state.percentages.Banker}%`} color="text-banker" />
              <StatCard label="Tie" value={`${state.percentages.Tie}%`} color="text-tie" />
            </div>

            {/* Monte Carlo — indicador secundário discreto */}
            <div className="glass rounded-lg px-4 py-2 flex items-center gap-3">
              <TrendingUp className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="text-xs text-muted-foreground">Monte Carlo:</span>
              <span className="text-xs font-mono text-player">P {state.monte_carlo.Player}%</span>
              <span className="text-xs font-mono text-banker">B {state.monte_carlo.Banker}%</span>
              <span className="text-xs font-mono text-tie">T {state.monte_carlo.Tie}%</span>
            </div>

            {/* Tabs for Patterns, Strategies, Triggers */}
            <Tabs defaultValue="patterns" className="glass rounded-lg p-4">
              <TabsList className="grid grid-cols-3 mb-4 bg-surface">
                <TabsTrigger value="patterns" data-testid="tab-patterns">Padrões</TabsTrigger>
                <TabsTrigger value="strategies" data-testid="tab-strategies">Estratégias</TabsTrigger>
                <TabsTrigger value="triggers" data-testid="tab-triggers">Gatilhos</TabsTrigger>
              </TabsList>

              <TabsContent value="patterns">
                <PatternHeatmap patterns={state.patterns} triggerResults={state.trigger_results} />
              </TabsContent>

              <TabsContent value="strategies">
                {/* Auto-seleção toggle */}
                <div className="flex items-center justify-between glass rounded p-3 mb-3">
                  <div>
                    <p className="text-sm font-medium">Auto-seleção inteligente</p>
                    <p className="text-xs text-muted-foreground">Troca automaticamente para a estratégia com mais acertos</p>
                  </div>
                  <Switch
                    checked={state.auto_select}
                    onCheckedChange={handleAutoSelect}
                  />
                </div>

                <StrategySelector
                  active={state.active_strategy}
                  onChange={handleStrategyChange}
                  strategyStats={state.strategy_stats}
                  autoSelect={state.auto_select}
                />

                <div className="mt-4 space-y-2">
                  <Label className="text-sm">
                    Probabilidade mínima: {localProbability}%
                  </Label>
                  <Slider
                    value={[localProbability]}
                    onValueChange={(v) => setLocalProbability(v[0])}
                    onValueCommit={handleProbabilityChange}
                    min={40}
                    max={90}
                    step={5}
                    className="cursor-pointer"
                    data-testid="probability-slider"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Mais sinais (40%)</span>
                    <span>Menos sinais (90%)</span>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="triggers">
                <UserTriggers triggerResults={state.trigger_results} onSave={handleSaveTriggers} />
              </TabsContent>
            </Tabs>
          </div>

          {/* Right Column - Signal & Logs */}
          <div className="lg:col-span-4 space-y-4">
            {/* Active Signal */}
            <SignalCard
              signal={state.current_signal}
              onFeedback={handleFeedback}
              soundEnabled={soundEnabled}
              galeCount={galeDisplay}
            />

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={handleReset}
                className="border-white/20 hover:bg-white/10"
                data-testid="reset-btn"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Reset Placar
              </Button>
              <Button
                onClick={() => window.open("https://cassino.bet.br/games/evolution/bac-bo", "_blank")}
                className="bg-player text-black hover:bg-player/90"
                data-testid="goto-bacbo-btn"
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                Ir para Bac Bo
              </Button>
            </div>

            {/* Logs */}
            <div className="glass rounded-lg p-4" data-testid="logs-panel">
              <h3 className="font-heading font-semibold mb-3 flex items-center gap-2">
                <Settings className="w-5 h-5 text-player" />
                Logs de Análise
              </h3>
              <ScrollArea className="h-64">
                {state.logs.length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-4">
                    Nenhum log ainda...
                  </p>
                ) : (
                  [...state.logs].reverse().map((log, index) => (
                    <LogItem key={index} log={log} />
                  ))
                )}
              </ScrollArea>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
