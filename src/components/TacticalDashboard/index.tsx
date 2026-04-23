"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { ShieldAlert, Crosshair, MapPin, Layers, Target, History, Trash2, ChevronLeft, Activity, AlertTriangle, CheckCircle2, Cctv, Hash, Search, X, Route } from 'lucide-react';
import MapView from './MapView';
import { useTacticalData } from './useTacticalData';

const TODAS_AIS = Array.from({ length: 34 }, (_, i) => `AIS${String(i + 1).padStart(2, '0')}`);

export default function TacticalDashboard() {
  const [aisAtivas, setAisAtivas] = useState<string[]>([]);
  const [modoMapa, setModoMapa] = useState<'alerta' | 'historico'>('alerta');
  const [periodoHistorico, setPeriodoHistorico] = useState<'24h' | '7d' | '30d'>('7d');
  const [focusHexId, setFocusHexId] = useState<string | null>(null);
  const [mostrarRota, setMostrarRota] = useState(true);

  const [focoSelecionado, setFocoSelecionado] = useState('ROUBO');
  const [distanciaMaxKm, setDistanciaMaxKm] = useState(5.0);
  const [frotaConfig, setFrotaConfig] = useState<string[]>([]);

  const [isAisModalOpen, setIsAisModalOpen] = useState(false);
  const [aisSearch, setAisSearch] = useState('');
  const [aisDraft, setAisDraft] = useState<string[]>([]);

  const {
    dataMalha = [], poligonosAis = [], rotaPatrulha,
    loadingMapa, loadingRota, gerarPontosBase, limparViaturas,
    diagnostico, loadingDiag, buscarDiagnostico,
    ocorrenciasLocal, loadingOcorrencias, buscarOcorrenciasLocal
  } = useTacticalData(aisAtivas);

  const abrirModalAIS = () => {
    setAisDraft([...aisAtivas]);
    setIsAisModalOpen(true);
  };

  const toggleAisDraft = (ais: string) => {
    setAisDraft(prev => prev.includes(ais) ? prev.filter(a => a !== ais) : [...prev, ais]);
  };

  const confirmarSelecaoAIS = () => {
    setAisAtivas(aisDraft);
    setFocusHexId(null);
    setIsAisModalOpen(false);
  };

  useEffect(() => {
    if (focusHexId) {
      buscarDiagnostico(focusHexId);
      buscarOcorrenciasLocal(focusHexId, periodoHistorico); 
    }
  }, [focusHexId, periodoHistorico, buscarDiagnostico, buscarOcorrenciasLocal]);

  // Função dinâmica para as Legendas de Histórico
  const getLegendaHistorico = (nivel: number) => {
    if (periodoHistorico === '24h') {
      if (nivel === 5) return '3+ Ocorrências';
      if (nivel === 4) return '2 Ocorrências';
      if (nivel === 3) return '1 Ocorrência';
      if (nivel === 2) return 'N/A'; // Numa janela de 24h, a escala é mais curta
      return 'Sem Ocorrências';
    }
    if (periodoHistorico === '7d') {
      if (nivel === 5) return '10+ Ocorrências';
      if (nivel === 4) return '5 a 9 Ocorrências';
      if (nivel === 3) return '3 a 4 Ocorrências';
      if (nivel === 2) return '1 a 2 Ocorrências';
      return 'Sem Ocorrências';
    }
    // 30d
    if (nivel === 5) return '25+ Ocorrências';
    if (nivel === 4) return '15 a 24 Ocorrências';
    if (nivel === 3) return '5 a 14 Ocorrências';
    if (nivel === 2) return '2 a 4 Ocorrências';
    return '0 a 1 Ocorrência';
  };

  const topAreas = useMemo(() => {
    if (!dataMalha || dataMalha.length === 0) return [];
    return [...dataMalha]
      .sort((a, b) => {
        if (modoMapa === 'historico') return (b[`hist_${periodoHistorico}` as keyof typeof b] as number) - (a[`hist_${periodoHistorico}` as keyof typeof a] as number);
        return b.score_tatico - a.score_tatico;
      })
      .slice(0, 10);
  }, [dataMalha, modoMapa, periodoHistorico]);

  const getDadosFoco = () => {
    if (!focusHexId) return null;
    return dataMalha.find(h => h.hex_id === focusHexId);
  };
  const dadosFoco = getDadosFoco();
  const aisFiltradas = TODAS_AIS.filter(ais => ais.toLowerCase().includes(aisSearch.toLowerCase()));

  return (
    <div className="flex h-screen bg-black text-white font-sans overflow-hidden relative">
      {isAisModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="bg-gray-900 border border-gray-700 rounded-xl w-[600px] max-h-[85vh] flex flex-col shadow-2xl">
            <div className="p-5 border-b border-gray-800 flex justify-between items-center bg-gray-950 rounded-t-xl">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-blue-500" /> Matriz de Territórios
                </h2>
              </div>
              <button onClick={() => setIsAisModalOpen(false)} className="text-gray-500 hover:text-white bg-gray-800 hover:bg-gray-700 p-2 rounded-lg transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 border-b border-gray-800 space-y-4 bg-gray-900">
              <div className="relative">
                <Search className="w-5 h-5 absolute left-3 top-2.5 text-gray-500" />
                <input type="text" placeholder="Buscar por AIS..." value={aisSearch} onChange={e => setAisSearch(e.target.value)} className="w-full bg-gray-950 border border-gray-700 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white outline-none focus:border-blue-500" />
              </div>
              <div className="flex gap-3">
                <button onClick={() => setAisDraft(TODAS_AIS)} className="flex-1 py-2 text-xs font-bold uppercase bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg border border-gray-700">Selecionar Todas</button>
                <button onClick={() => setAisDraft([])} className="flex-1 py-2 text-xs font-bold uppercase bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg border border-gray-700">Limpar</button>
              </div>
            </div>
            <div className="p-5 overflow-y-auto flex-1 custom-scrollbar bg-[#0a0a0a]">
              <div className="grid grid-cols-4 gap-3">
                {aisFiltradas.map(ais => (
                  <button key={ais} onClick={() => toggleAisDraft(ais)} className={`py-3 px-2 rounded-lg text-sm font-mono font-bold transition-all duration-200 ${aisDraft.includes(ais) ? 'bg-blue-600 text-white border border-blue-400 scale-105' : 'bg-gray-900 text-gray-400 border border-gray-800'}`}>
                    {ais}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-5 border-t border-gray-800 bg-gray-950 rounded-b-xl flex justify-between items-center">
              <span className="text-sm font-bold text-gray-400"><span className="text-blue-400">{aisDraft.length}</span> / 34 ativas</span>
              <button onClick={confirmarSelecaoAIS} className="py-2.5 px-8 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg">Confirmar e Analisar</button>
            </div>
          </div>
        </div>
      )}

      {/* BARRA LATERAL */}
      <div className="w-[400px] bg-[#0a0a0a] border-r border-gray-800 flex flex-col z-10 shadow-2xl overflow-y-auto custom-scrollbar">
        <div className="p-5 border-b border-gray-800 bg-gray-900 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(37,99,235,0.5)]">
              <ShieldAlert className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">COMANDO TÁTICO</h1>
              <p className="text-xs text-blue-400 font-medium uppercase tracking-wider">Inteligência Operacional</p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-6 flex-1 relative">
          {focusHexId ? (
            <div className="animate-in fade-in duration-300">
              <button onClick={() => setFocusHexId(null)} className="flex items-center gap-2 text-sm text-gray-400 hover:text-white mb-4 bg-gray-900 border border-gray-800 px-3 py-1.5 rounded">
                <ChevronLeft className="w-4 h-4" /> Voltar
              </button>

              <div className="bg-gray-900 border border-gray-800 rounded-lg p-5 shadow-xl mb-4">
                <div className="flex items-center gap-2 mb-1">
                  <Activity className="w-5 h-5 text-blue-500" />
                  <h2 className="text-sm font-bold text-gray-300 uppercase tracking-widest">Informações do Local</h2>
                </div>
                <p className="text-[10px] font-mono text-gray-500 mb-5 border-b border-gray-800 pb-3">ID: {focusHexId}</p>

                {dadosFoco && (
                  <div className="grid grid-cols-2 gap-3 mb-6">
                    <div className="bg-gray-950 p-3 rounded border border-gray-800">
                      <div className="flex items-center gap-1.5 text-gray-400 mb-1">
                        <Target className="w-3.5 h-3.5" /> <span className="text-[10px] uppercase">Índice Tático</span>
                      </div>
                      <span className={`text-lg font-bold ${dadosFoco.nivel_prioridade >= 4 ? 'text-red-500' : 'text-orange-400'}`}>
                        {dadosFoco.score_tatico.toFixed(1)} <span className="text-[10px] text-gray-500 font-normal">/ 10</span>
                      </span>
                    </div>
                    <div className="bg-gray-950 p-3 rounded border border-gray-800">
                      <div className="flex items-center gap-1.5 text-gray-400 mb-1">
                        <Activity className="w-3.5 h-3.5" /> <span className="text-[10px] uppercase">Previsão (48h)</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-lg font-bold text-blue-400">
                          {dadosFoco.crimes_previstos_48h.toFixed(1)} <span className="text-[10px] text-gray-500 font-normal">crimes</span>
                        </span>
                        <span className="text-[9px] font-bold text-red-400 truncate uppercase mt-0.5">
                          ALVO: {dadosFoco.alvo_principal}
                        </span>
                      </div>
                    </div>
                    <div className="bg-gray-950 p-3 rounded border border-gray-800 col-span-2">
                      <div className="flex items-center gap-1.5 text-gray-400 mb-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> <span className="text-[10px] uppercase">Status de Alerta</span>
                      </div>
                      <span className="text-sm font-bold text-gray-200">{dadosFoco.status}</span>
                    </div>
                  </div>
                )}

                {loadingDiag ? (
                  <div className="flex flex-col items-center justify-center py-6 border-t border-gray-800">
                    <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mb-3"></div>
                    <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">A gerar diagnóstico...</span>
                  </div>
                ) : diagnostico ? (
                  <div className="space-y-5 border-t border-gray-800 pt-5">
                    {diagnostico.erro ? (
                      <div className="p-4 bg-red-950/50 border border-red-900 rounded-lg text-center">
                        <p className="text-xs text-red-400">{diagnostico.erro}</p>
                      </div>
                    ) : (
                      <>
                        <div className={`p-4 rounded-lg border ${diagnostico.tipologia_sugerida?.includes('Tranquilo') ? 'bg-green-950/30 border-green-900/50' : 'bg-red-950/30 border-red-900/50'}`}>
                          <div className="flex items-start gap-3">
                            <CheckCircle2 className={`w-5 h-5 shrink-0 mt-0.5 ${diagnostico.tipologia_sugerida?.includes('Tranquilo') ? 'text-green-500' : 'text-red-500'}`} />
                            <div>
                              <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Tipologia</p>
                              <p className="text-sm font-bold leading-snug">{diagnostico.tipologia_sugerida}</p>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                ) : null}

                {/* A LISTA DE OCORRÊNCIAS ESTÁ DE VOLTA AQUI! */}
                <div className="mt-6 border-t border-gray-800 pt-5">
                  <h3 className="text-[10px] text-gray-500 uppercase font-bold mb-4 flex items-center gap-2">
                    <History className="w-3 h-3" /> Registro de Atividades ({periodoHistorico})
                  </h3>

                  {loadingOcorrencias ? (
                    <div className="animate-pulse space-y-2">
                      <div className="h-10 bg-gray-900 rounded"></div>
                      <div className="h-10 bg-gray-900 rounded"></div>
                    </div>
                  ) : ocorrenciasLocal && ocorrenciasLocal.length > 0 ? (
                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                      {ocorrenciasLocal.map((oc, i) => (
                        <div key={i} className="bg-gray-950 border-l-2 border-red-600 p-2.5 rounded-r flex justify-between items-center group hover:bg-gray-900 transition-colors">
                          <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-gray-200 uppercase truncate max-w-[180px]" title={oc.tipo}>
                              {oc.tipo}
                            </span>
                            <span className="text-[9px] text-gray-500 font-mono">ID: {oc.id}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] font-mono text-red-500/80 bg-red-950/20 px-1.5 py-0.5 rounded border border-red-900/30">
                              {oc.data}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 bg-gray-950 rounded border border-dashed border-gray-800 text-center">
                      <span className="text-[10px] text-gray-600 uppercase">Nenhum registro neste período ({periodoHistorico})</span>
                    </div>
                  )}
                </div>

              </div>
            </div>
          ) : (
            <div className="animate-in fade-in duration-300 space-y-6">

              {/* SELETOR DE TERRITÓRIO */}
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-xs text-gray-500 uppercase font-bold flex items-center gap-2"><MapPin className="w-4 h-4" /> Território</h3>
                  <span className="text-[10px] font-bold bg-blue-900/40 text-blue-400 px-2 py-0.5 rounded border border-blue-800/50">{aisAtivas.length}/34 AIS</span>
                </div>
                <button onClick={abrirModalAIS} className="w-full py-2.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-sm font-bold text-gray-300 transition-colors">
                  Configurar Malha Ativa
                </button>
              </div>

              {/* CAMADAS (I.A. E HISTÓRICO) */}
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-3">
                <h3 className="text-xs text-gray-500 uppercase font-bold mb-3 flex items-center gap-2"><Layers className="w-4 h-4" /> Visualização</h3>
                <div className="flex flex-col gap-2">
                  <button onClick={() => setModoMapa('alerta')} className={`flex items-center gap-3 p-3 text-sm text-left border rounded transition-colors ${modoMapa === 'alerta' ? 'bg-orange-900/30 border-orange-500 text-orange-400 font-bold' : 'border-gray-800 text-gray-400 hover:bg-gray-800'}`}>
                    <Target className="w-4 h-4" /> Alerta Tático (Motor I.A.)
                  </button>
                  
                  <div className={`p-2 border rounded transition-colors ${modoMapa === 'historico' ? 'bg-red-900/20 border-red-500' : 'border-gray-800'}`}>
                    <button onClick={() => setModoMapa('historico')} className={`flex items-center gap-3 w-full p-1 text-sm text-left ${modoMapa === 'historico' ? 'text-red-400 font-bold' : 'text-gray-400 hover:text-gray-200'}`}>
                      <History className="w-4 h-4" /> Fatos Consolidados (Histórico)
                    </button>
                    {modoMapa === 'historico' && (
                      <div className="flex gap-1 mt-3">
                        {['24h', '7d', '30d'].map(p => (
                          <button key={p} onClick={() => setPeriodoHistorico(p as any)} className={`flex-1 text-[10px] py-1.5 border rounded font-bold uppercase transition-colors ${periodoHistorico === p ? 'bg-red-500 border-red-500 text-white' : 'border-red-900/50 text-red-500/50 hover:border-red-500/80'}`}>
                            {p}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* DESPACHO ESTRATÉGICO INTELIGENTE */}
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xs text-blue-400 uppercase font-bold flex items-center gap-2">
                    <Route className="w-4 h-4" /> Despacho de Tropa
                  </h3>
                  <span className="text-[10px] font-bold bg-gray-800 px-2 py-0.5 rounded text-gray-400">
                    Limite: {distanciaMaxKm} Km/Viatura
                  </span>
                </div>
                
                <div className="grid grid-cols-3 gap-2 mb-3 border-b border-gray-800 pb-3">
                  <div className="col-span-2">
                    <select value={focoSelecionado} onChange={(e) => setFocoSelecionado(e.target.value)} className="w-full bg-gray-800 text-xs p-2 rounded border border-gray-700 text-white outline-none focus:border-blue-500">
                      <option value="ROUBO">Roubo / Assalto</option>
                      <option value="HOMIC">Crimes Letais (CVLI)</option>
                      <option value="FURTO">Furtos</option>
                      <option value="TRÁFICO">Tráfico de Drogas</option>
                    </select>
                  </div>
                  <button 
                    onClick={() => setFrotaConfig([...frotaConfig, focoSelecionado])}
                    className="bg-gray-800 hover:bg-gray-700 border border-gray-700 text-xs font-bold text-gray-300 rounded transition-colors"
                  >
                    + Adicionar
                  </button>
                </div>

                <div className="mb-4">
                  <label className="text-[10px] text-gray-500 uppercase font-bold mb-2 block">Frota em Prontidão:</label>
                  {frotaConfig.length === 0 ? (
                    <div className="text-center py-4 border border-dashed border-gray-700 rounded bg-gray-950 text-[10px] text-gray-500">
                      Nenhuma viatura configurada.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-[120px] overflow-y-auto custom-scrollbar pr-1">
                      {frotaConfig.map((foco, idx) => (
                        <div key={idx} className="flex justify-between items-center bg-gray-950 border border-gray-800 p-2 rounded">
                          <span className="text-xs font-mono font-bold text-gray-300">VTR-{String(idx + 1).padStart(2, '0')}</span>
                          <span className="text-[10px] font-bold text-orange-400 bg-orange-900/20 px-2 py-0.5 rounded">Foco: {foco}</span>
                          <button 
                            onClick={() => setFrotaConfig(frotaConfig.filter((_, i) => i !== idx))}
                            className="text-gray-500 hover:text-red-500 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => { setModoMapa('alerta'); gerarPontosBase(frotaConfig, distanciaMaxKm).then(() => setMostrarRota(true)); }}
                    disabled={loadingRota || aisAtivas.length === 0 || frotaConfig.length === 0}
                    className="flex-1 py-3 px-4 rounded-lg text-sm font-bold bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 transition-colors shadow-lg"
                  >
                    {loadingRota ? 'A Traçar Rotas...' : 'Despachar Frota'}
                  </button>

                  {rotaPatrulha?.frota?.length > 0 && (
                    <button onClick={() => { limparViaturas(); setMostrarRota(false); }} className="py-3 px-4 rounded-lg text-sm font-bold bg-red-950 hover:bg-red-600 text-red-400 hover:text-white transition-colors border border-red-900">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* RANKING ADAPTADO PARA O SCORE UNIFICADO */}
              {dataMalha?.length > 0 && (
                <div>
                  <h3 className="text-xs text-gray-500 uppercase font-bold mb-3 flex items-center gap-2"><Crosshair className="w-4 h-4" /> Zonas Críticas</h3>
                  <div className="space-y-2 pb-4">
                    {topAreas.map((item, idx) => {
                      const valor = modoMapa === 'historico' ? item[`hist_${periodoHistorico}` as keyof typeof item] as number : item.score_tatico;
                      const nivel = item.nivel_prioridade;

                      return (
                        <button key={item.hex_id} onClick={() => setFocusHexId(item.hex_id)} className="w-full flex items-center gap-3 p-2 bg-gray-900 border border-gray-800 hover:border-gray-600 rounded-lg group text-left">
                          <div className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold text-white shadow-md ${nivel >= 5 ? 'bg-[#9f1239]' : nivel === 4 ? 'bg-[#ef4444]' : nivel === 3 ? 'bg-[#f97316]' : nivel === 2 ? 'bg-[#eab308]' : 'bg-[#22c55e]'}`}>
                            {idx + 1}
                          </div>
                          <div className="flex-1">
                            <p className="text-xs font-mono text-gray-300">ID: {item.hex_id.substring(0, 8)}</p>
                            <div className="flex justify-between mt-1 text-[10px] text-gray-500 font-bold">
                              <span>{modoMapa === 'historico' ? `Registos: ${valor}` : `Índice: ${valor.toFixed(1)} / 10`}</span>
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 relative">
        <MapView
          data={dataMalha} poligonosAis={poligonosAis} rota={rotaPatrulha} mostrarRota={mostrarRota}
          modoMapa={modoMapa} periodoHistorico={periodoHistorico} focusHexId={focusHexId}
          onHexClick={(id) => setFocusHexId(id)}
        />

        {dataMalha?.length > 0 && !focusHexId && (
          <div className="absolute bottom-8 right-8 bg-gray-950/90 backdrop-blur-md border border-gray-800 p-4 rounded-xl shadow-2xl z-20 pointer-events-none">
            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 border-b border-gray-800 pb-2">
              {modoMapa === 'historico' ? `Densidade Criminal (${periodoHistorico})` : 'Grau de Alerta (I.A.)'}
            </h4>
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded bg-[#e11d48] border border-[#be123c] opacity-90 shadow-[0_0_8px_#e11d48]"></div>
                <span className="text-xs font-medium text-gray-200">{modoMapa === 'historico' ? getLegendaHistorico(5) : 'Nível 5 - Crítico (Índice ≥ 8.0)'}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded bg-[#f97316] border border-[#c2410c] opacity-90"></div>
                <span className="text-xs font-medium text-gray-200">{modoMapa === 'historico' ? getLegendaHistorico(4) : 'Nível 4 - Alto (Índice ≥ 6.0)'}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded bg-[#eab308] border border-[#a16207] opacity-90"></div>
                <span className="text-xs font-medium text-gray-200">{modoMapa === 'historico' ? getLegendaHistorico(3) : 'Nível 3 - Atenção (Índice ≥ 4.0)'}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded bg-[#38bdf8] border border-[#0284c7] opacity-90"></div>
                <span className="text-xs font-medium text-gray-200">{modoMapa === 'historico' ? getLegendaHistorico(2) : 'Nível 2 - Moderado (Índice ≥ 2.0)'}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded bg-[#22c55e] border border-[#16a34a] opacity-60"></div>
                <span className="text-xs font-medium text-gray-400">{modoMapa === 'historico' ? getLegendaHistorico(1) : 'Nível 1 - Tranquilo (Índice < 2.0)'}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}