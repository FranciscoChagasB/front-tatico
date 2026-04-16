"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { ShieldAlert, Crosshair, MapPin, Layers, Target, Shield, Map as MapIcon, History, Trash2, ChevronLeft, Activity, AlertTriangle, CheckCircle2, Cctv, Hash, Search, X } from 'lucide-react';
import MapView from './MapView';
import { useTacticalData } from './useTacticalData';

const TODAS_AIS = Array.from({ length: 34 }, (_, i) => `AIS${String(i + 1).padStart(2, '0')}`);

export default function TacticalDashboard() {
  const [aisAtivas, setAisAtivas] = useState<string[]>([]);
  const [modoMapa, setModoMapa] = useState<'risco' | 'vulnerabilidade' | 'previsao' | 'historico'>('vulnerabilidade');
  const [periodoHistorico, setPeriodoHistorico] = useState<'24h' | '48h' | '7d' | '14d'>('7d');
  const [focusHexId, setFocusHexId] = useState<string | null>(null);
  const [qtdViaturas, setQtdViaturas] = useState(0);
  const [mostrarRota, setMostrarRota] = useState(true);
  
  // MODAL STATES
  const [isAisModalOpen, setIsAisModalOpen] = useState(false);
  const [aisSearch, setAisSearch] = useState('');
  
  const [aisDraft, setAisDraft] = useState<string[]>([]);

  const { 
    dataMalha = [], poligonosAis = [], rotaPatrulha, 
    loadingMapa, loadingRota, gerarPontosBase, limparViaturas,
    diagnostico, loadingDiag, buscarDiagnostico, 
    ocorrenciasLocal, loadingOcorrencias, buscarOcorrenciasLocal
  } = useTacticalData(aisAtivas);

  // Abre o modal e copia as AIS reais para o Rascunho
  const abrirModalAIS = () => {
    setAisDraft([...aisAtivas]);
    setIsAisModalOpen(true);
  };

  // Quando clica num botão de AIS DENTRO do modal
  const toggleAisDraft = (ais: string) => {
    setAisDraft(prev => prev.includes(ais) ? prev.filter(a => a !== ais) : [...prev, ais]);
  };

  // Botão "Confirmar e Analisar"
  const confirmarSelecaoAIS = () => {
    setAisAtivas(aisDraft);
    setFocusHexId(null);
    setIsAisModalOpen(false);
  };

  useEffect(() => {
    if (focusHexId) {
      buscarDiagnostico(focusHexId);
      buscarOcorrenciasLocal(focusHexId);
    }
  }, [focusHexId, buscarDiagnostico, buscarOcorrenciasLocal]);

  const getNivel = (score: number, isHistorico: boolean) => {
    if (isHistorico) {
      if (score >= 5) return 5;
      if (score >= 3) return 4;
      if (score >= 2) return 3;
      if (score >= 1) return 2;
      return 1;
    }
    if (score >= 70) return 5;
    if (score >= 50) return 4;
    if (score >= 30) return 3;
    if (score >= 15) return 2;
    return 1;
  };

  const topAreas = useMemo(() => {
    if (!dataMalha || dataMalha.length === 0) return [];
    return [...dataMalha]
      .sort((a, b) => {
        if (modoMapa === 'historico') return b[`hist_${periodoHistorico}` as keyof typeof b] as number - (a[`hist_${periodoHistorico}` as keyof typeof a] as number);
        if (modoMapa === 'vulnerabilidade') return b.vulnerabilidade_atual - a.vulnerabilidade_atual;
        if (modoMapa === 'risco') return b.risco_atual - a.risco_atual;
        return b.risco_1w - a.risco_1w;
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
          <div className="bg-gray-900 border border-gray-700 rounded-xl w-[600px] max-h-[85vh] flex flex-col shadow-2xl animate-in zoom-in-95 duration-200">
            
            <div className="p-5 border-b border-gray-800 flex justify-between items-center bg-gray-950 rounded-t-xl">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-blue-500"/> Matriz de Territórios
                </h2>
                <p className="text-xs text-gray-400 mt-1">Selecione as Áreas Integradas de Segurança para análise</p>
              </div>
              <button onClick={() => setIsAisModalOpen(false)} className="text-gray-500 hover:text-white bg-gray-800 hover:bg-gray-700 p-2 rounded-lg transition-colors">
                <X className="w-5 h-5"/>
              </button>
            </div>

            <div className="p-5 border-b border-gray-800 space-y-4 bg-gray-900">
              <div className="relative">
                <Search className="w-5 h-5 absolute left-3 top-2.5 text-gray-500" />
                <input
                  type="text"
                  placeholder="Buscar por AIS (Ex: AIS12)..."
                  value={aisSearch}
                  onChange={e => setAisSearch(e.target.value)}
                  className="w-full bg-gray-950 border border-gray-700 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white outline-none focus:border-blue-500 transition-colors"
                />
              </div>
              <div className="flex gap-3">
                <button onClick={() => setAisDraft(TODAS_AIS)} className="flex-1 py-2 text-xs font-bold uppercase tracking-wider bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg border border-gray-700 transition-colors">
                  Selecionar Todas
                </button>
                <button onClick={() => setAisDraft([])} className="flex-1 py-2 text-xs font-bold uppercase tracking-wider bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg border border-gray-700 transition-colors">
                  Limpar Seleção
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto flex-1 custom-scrollbar bg-[#0a0a0a]">
              {aisFiltradas.length === 0 ? (
                <div className="text-center text-gray-500 py-10 text-sm">Nenhuma AIS encontrada com "{aisSearch}"</div>
              ) : (
                <div className="grid grid-cols-4 gap-3">
                  {aisFiltradas.map(ais => (
                    <button
                      key={ais}
                      onClick={() => toggleAisDraft(ais)}
                      className={`py-3 px-2 rounded-lg text-sm font-mono font-bold transition-all duration-200 ${
                        aisDraft.includes(ais) 
                          ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.3)] border border-blue-400 scale-105' 
                          : 'bg-gray-900 text-gray-400 border border-gray-800 hover:bg-gray-800 hover:text-white hover:border-gray-600'
                      }`}
                    >
                      {ais}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 border-t border-gray-800 bg-gray-950 rounded-b-xl flex justify-between items-center">
              <span className="text-sm font-bold text-gray-400">
                <span className="text-blue-400">{aisDraft.length}</span> / 34 ativas
              </span>
              <button onClick={confirmarSelecaoAIS} className="py-2.5 px-8 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg transition-colors shadow-lg">
                Confirmar e Analisar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="w-[400px] bg-[#0a0a0a] border-r border-gray-800 flex flex-col z-10 shadow-2xl overflow-y-auto custom-scrollbar">
        
        <div className="p-5 border-b border-gray-800 bg-gray-900 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(37,99,235,0.5)]">
              <ShieldAlert className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">GERENCIAMENTO TÁTICO</h1>
              <p className="text-xs text-blue-400 font-medium uppercase tracking-wider">Painel de Comando</p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-6 flex-1 relative">
          
          {focusHexId ? (
            <div className="animate-in fade-in slide-in-from-right-4 duration-300">
              <button 
                onClick={() => setFocusHexId(null)}
                className="flex items-center gap-2 text-sm text-gray-400 hover:text-white mb-4 bg-gray-900 border border-gray-800 px-3 py-1.5 rounded transition-colors"
              >
                <ChevronLeft className="w-4 h-4" /> Voltar ao Painel Geral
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
                        <Cctv className="w-3.5 h-3.5" /> <span className="text-[10px] uppercase">Câmeras</span>
                      </div>
                      <span className="text-lg font-bold text-gray-200">{dadosFoco.peso_cobertura}</span>
                    </div>
                    <div className="bg-gray-950 p-3 rounded border border-gray-800">
                      <div className="flex items-center gap-1.5 text-gray-400 mb-1">
                        <Hash className="w-3.5 h-3.5" /> <span className="text-[10px] uppercase">Crimes (14d)</span>
                      </div>
                      <span className="text-lg font-bold text-red-400">{dadosFoco.hist_14d}</span>
                    </div>
                    <div className="bg-gray-950 p-3 rounded border border-gray-800">
                      <div className="flex items-center gap-1.5 text-gray-400 mb-1">
                        <Target className="w-3.5 h-3.5" /> <span className="text-[10px] uppercase">Risco I.A.</span>
                      </div>
                      <span className="text-lg font-bold text-orange-400">{dadosFoco.risco_atual.toFixed(1)}%</span>
                    </div>
                    <div className="bg-gray-950 p-3 rounded border border-gray-800">
                      <div className="flex items-center gap-1.5 text-gray-400 mb-1">
                        <Shield className="w-3.5 h-3.5" /> <span className="text-[10px] uppercase">Vulnerabilidade</span>
                      </div>
                      <span className="text-lg font-bold text-blue-400">{dadosFoco.vulnerabilidade_atual.toFixed(1)}%</span>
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
                    
                    {/* DEFESA CONTRA ERROS DA API */}
                    {diagnostico.erro ? (
                      <div className="p-4 bg-red-950/50 border border-red-900 rounded-lg text-center">
                        <AlertTriangle className="w-6 h-6 text-red-500 mx-auto mb-2" />
                        <p className="text-xs text-red-400 font-mono">{diagnostico.erro}</p>
                      </div>
                    ) : (
                      <>
                        <div className={`p-4 rounded-lg border ${
                          // O sinal de interrogação (?) protege contra o erro de "undefined"
                          diagnostico.tipologia_sugerida?.includes('Tranquilo') || diagnostico.tipologia_sugerida?.includes('Monitoramento')
                            ? 'bg-green-950/30 border-green-900/50' 
                            : 'bg-red-950/30 border-red-900/50'
                        }`}>
                          <div className="flex items-start gap-3">
                            {diagnostico.tipologia_sugerida?.includes('Tranquilo') || diagnostico.tipologia_sugerida?.includes('Monitoramento') ? (
                              <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
                            ) : (
                              <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                            )}
                            <div>
                              <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Avaliação Tática (I.A.)</p>
                              <p className={`text-sm font-bold leading-snug ${
                                diagnostico.tipologia_sugerida?.includes('Tranquilo') || diagnostico.tipologia_sugerida?.includes('Monitoramento') ? 'text-green-400' : 'text-red-400'
                              }`}>
                                {diagnostico.tipologia_sugerida}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* NOVA SESSÃO: PERFIL DE AMEAÇAS ESPECÍFICAS (CRIME E HORA) */}
                        {diagnostico.ameacas_especificas && diagnostico.ameacas_especificas.length > 0 && (
                          <div>
                            <h3 className="text-[10px] text-gray-500 uppercase font-bold mb-3 flex items-center gap-1 group relative">
                              Assinatura Criminal do Local
                            </h3>
                            <div className="space-y-2">
                              {diagnostico.ameacas_especificas.map((ameaca: any, i: number) => (
                                <div key={i} className="bg-gray-950 border border-gray-800 p-2.5 rounded group hover:border-gray-600 transition-colors">
                                  <div className="flex justify-between items-start mb-1.5">
                                    <span className="text-xs font-bold text-gray-200 uppercase truncate max-w-[200px]" title={ameaca.crime}>
                                      {ameaca.crime}
                                    </span>
                                    <span className="text-[10px] font-bold text-orange-400 bg-orange-950/30 px-1.5 rounded border border-orange-900/50">
                                      {ameaca.vulnerabilidade}%
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 text-[10px] text-gray-500">
                                    <span className="bg-gray-900 px-1.5 py-0.5 rounded font-mono border border-gray-800 flex items-center gap-1">
                                      <History className="w-3 h-3" /> {ameaca.faixa_horario}
                                    </span>
                                    <span>({ameaca.ocorrencias_historicas} regs)</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ) : null}

                <div className="mt-6 border-t border-gray-800 pt-5">
                  <h3 className="text-[10px] text-gray-500 uppercase font-bold mb-4 flex items-center gap-2">
                    <History className="w-3 h-3" /> Registro de Atividades (14d)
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
                      <span className="text-[10px] text-gray-600 uppercase">Nenhum registro bruto neste período</span>
                    </div>
                  )}
                </div>

              </div>
            </div>
          ) : (
            <div className="animate-in fade-in duration-300 space-y-6">
              
              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-xs text-gray-500 uppercase font-bold flex items-center gap-2"><MapPin className="w-4 h-4" /> Território</h3>
                  <span className="text-[10px] font-bold bg-blue-900/40 text-blue-400 px-2 py-0.5 rounded border border-blue-800/50">
                    {aisAtivas.length}/34 AIS
                  </span>
                </div>
                
                <button 
                  onClick={abrirModalAIS} 
                  className="w-full py-2.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-sm font-bold text-gray-300 transition-colors flex items-center justify-center gap-2"
                >
                  <MapPin className="w-4 h-4"/> Selecionar Matriz Geográfica
                </button>

                {aisAtivas.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {aisAtivas.slice(0, 5).map(ais => (
                      <span key={ais} className="text-[10px] font-mono bg-blue-600/20 text-blue-300 border border-blue-800/50 px-1.5 py-0.5 rounded">{ais}</span>
                    ))}
                    {aisAtivas.length > 5 && <span className="text-[10px] text-gray-500 py-0.5">+{aisAtivas.length - 5} outras</span>}
                  </div>
                )}
              </div>

              <div className="bg-gray-900 border border-gray-800 rounded-lg p-3">
                <h3 className="text-xs text-gray-500 uppercase font-bold mb-3 flex items-center gap-2"><MapIcon className="w-4 h-4" /> Camadas Operacionais</h3>
                <div className="flex flex-col gap-2">
                  <button onClick={() => setModoMapa('risco')} className={`flex items-center gap-3 p-2 text-sm text-left border rounded transition-colors ${modoMapa === 'risco' ? 'bg-orange-900/30 border-orange-500 text-orange-400' : 'border-gray-800 text-gray-400 hover:bg-gray-800'}`}>
                    <Target className="w-4 h-4" /> Áreas de Risco <span className="text-[10px] ml-auto opacity-50 bg-black/50 px-1.5 rounded">I.A.</span>
                  </button>
                  <button onClick={() => setModoMapa('vulnerabilidade')} className={`flex items-center gap-3 p-2 text-sm text-left border rounded transition-colors ${modoMapa === 'vulnerabilidade' ? 'bg-blue-900/30 border-blue-500 text-blue-400' : 'border-gray-800 text-gray-400 hover:bg-gray-800'}`}>
                    <Shield className="w-4 h-4" /> Vulnerabilidade <span className="text-[10px] ml-auto opacity-50 bg-black/50 px-1.5 rounded">Defesa</span>
                  </button>
                  <button onClick={() => setModoMapa('previsao')} className={`flex items-center gap-3 p-2 text-sm text-left border rounded transition-colors ${modoMapa === 'previsao' ? 'bg-purple-900/30 border-purple-500 text-purple-400' : 'border-gray-800 text-gray-400 hover:bg-gray-800'}`}>
                    <MapIcon className="w-4 h-4" /> Previsão Tática <span className="text-[10px] ml-auto opacity-50 bg-black/50 px-1.5 rounded">1 Semana</span>
                  </button>
                  <div className={`p-2 border rounded transition-colors ${modoMapa === 'historico' ? 'bg-red-900/20 border-red-500' : 'border-gray-800'}`}>
                    <button onClick={() => setModoMapa('historico')} className={`flex items-center gap-3 w-full text-sm text-left ${modoMapa === 'historico' ? 'text-red-400' : 'text-gray-400 hover:text-gray-200'}`}>
                      <History className="w-4 h-4" /> Histórico Bruto <span className="text-[10px] ml-auto opacity-50 bg-black/50 px-1.5 rounded">Real</span>
                    </button>
                    {modoMapa === 'historico' && (
                      <div className="flex gap-1 mt-3">
                        {['24h', '48h', '7d', '14d'].map(p => (
                          <button key={p} onClick={() => setPeriodoHistorico(p as any)} className={`flex-1 text-[10px] py-1 border rounded font-bold uppercase transition-colors ${periodoHistorico === p ? 'bg-red-500 border-red-500 text-white' : 'border-red-900/50 text-red-500/50 hover:border-red-500/80'}`}>
                            {p}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
                <h3 className="text-xs text-blue-400 uppercase font-bold mb-3 flex items-center gap-2"><Layers className="w-4 h-4" /> Posicionamento de Viaturas</h3>
                <div className="mb-4">
                  <label className="text-[10px] text-gray-500 uppercase">Qtd. Disponível (0 = Modo I.A.):</label>
                  <input type="number" min="0" value={qtdViaturas} onChange={(e) => setQtdViaturas(parseInt(e.target.value) || 0)} className="w-full bg-gray-800 text-sm p-2 rounded border border-gray-700 text-white mt-1 outline-none focus:border-blue-500 text-center font-mono" />
                </div>
                
                <div className="flex gap-2">
                  <button 
                    onClick={() => { setModoMapa('vulnerabilidade'); gerarPontosBase(qtdViaturas).then(() => setMostrarRota(true)); }} 
                    disabled={loadingRota || aisAtivas.length === 0} 
                    className="flex-1 py-2.5 px-4 rounded text-sm font-bold bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 transition-colors"
                  >
                    {loadingRota ? 'Calculando...' : 'Despachar Tropas'}
                  </button>
                  
                  {rotaPatrulha?.frota?.length > 0 && (
                    <button 
                      onClick={() => { limparViaturas(); setMostrarRota(false); }} 
                      title="Recolher Viaturas"
                      className="py-2.5 px-3 rounded text-sm font-bold bg-red-950 hover:bg-red-600 text-red-400 hover:text-white transition-colors border border-red-900 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {dataMalha?.length > 0 && (
                <div>
                  <h3 className="text-xs text-gray-500 uppercase font-bold mb-3 flex items-center gap-2"><Crosshair className="w-4 h-4" /> Ranking Crítico (Modo Atual)</h3>
                  <div className="space-y-2 pb-4">
                    {topAreas.map((item, idx) => {
                      const valor = modoMapa === 'historico' ? item[`hist_${periodoHistorico}` as keyof typeof item] as number :
                                    modoMapa === 'vulnerabilidade' ? item.vulnerabilidade_atual :
                                    modoMapa === 'risco' ? item.risco_atual : item.risco_1w;
                      
                      const nivel = getNivel(valor, modoMapa === 'historico');
                      
                      return (
                        <button key={item.hex_id} onClick={() => setFocusHexId(item.hex_id)} className="w-full flex items-center gap-3 p-2 bg-gray-900 border border-gray-800 hover:border-gray-600 rounded-lg group text-left">
                          <div className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold text-white shadow-md ${
                            nivel === 5 ? 'bg-[#9f1239]' : 
                            nivel === 4 ? 'bg-[#ef4444]' : 
                            nivel === 3 ? 'bg-[#f97316]' : 
                            nivel === 2 ? 'bg-[#eab308]' : 'bg-[#22c55e]'
                          }`}>
                            {idx + 1}
                          </div>
                          <div className="flex-1">
                            <p className="text-xs font-mono text-gray-300">ID: {item.hex_id.substring(0, 8)}</p>
                            <div className="flex justify-between mt-1 text-[10px] text-gray-500 font-bold">
                              <span>
                                {modoMapa === 'historico' ? `Registos: ${valor}` : `Score: ${valor.toFixed(1)}`}
                              </span>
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
        {loadingMapa && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 bg-black/80 border border-gray-700 px-4 py-2 rounded-full shadow-2xl">
            <span className="text-xs font-bold text-blue-400">SINCRONIZANDO MALHA...</span>
          </div>
        )}
        
        <MapView 
          data={dataMalha} poligonosAis={poligonosAis} rota={rotaPatrulha} mostrarRota={mostrarRota} 
          modoMapa={modoMapa} periodoHistorico={periodoHistorico} focusHexId={focusHexId}
          onHexClick={(id) => setFocusHexId(id)}
        />

        {dataMalha?.length > 0 && !focusHexId && (
          <div className="absolute bottom-8 right-8 bg-gray-950/90 backdrop-blur-md border border-gray-800 p-4 rounded-xl shadow-2xl z-20 pointer-events-none">
            <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3 border-b border-gray-800 pb-2">
              {modoMapa === 'historico' ? 'Densidade Criminal' : 'Nível de Alerta Tático'}
            </h4>
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded bg-[#9f1239] border border-[#be123c] opacity-90 shadow-[0_0_8px_#9f1239]"></div>
                <span className="text-xs font-medium text-gray-200">{modoMapa === 'historico' ? '5+ Ocorrências' : 'Nível 5 - Crítico (Score > 70)'}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded bg-[#ef4444] border border-[#f87171] opacity-90"></div>
                <span className="text-xs font-medium text-gray-200">{modoMapa === 'historico' ? '3 a 4 Ocorrências' : 'Nível 4 - Alto (Score > 50)'}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded bg-[#f97316] border border-[#fb923c] opacity-90"></div>
                <span className="text-xs font-medium text-gray-200">{modoMapa === 'historico' ? '2 Ocorrências' : 'Nível 3 - Médio (Score > 30)'}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded bg-[#eab308] border border-[#facc15] opacity-90"></div>
                <span className="text-xs font-medium text-gray-200">{modoMapa === 'historico' ? '1 Ocorrência' : 'Nível 2 - Atenção (Score > 15)'}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded bg-[#22c55e] border border-[#16a34a] opacity-60"></div>
                <span className="text-xs font-medium text-gray-400">{modoMapa === 'historico' ? 'Sem Ocorrências' : 'Nível 1 - Tranquilo (Score < 15)'}</span>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}