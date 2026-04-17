import { useState, useEffect, useCallback } from 'react';

export interface RiscoHex {
  hex_id: string;
  peso_cobertura: number;
  nivel_prioridade: number;
  risco_atual: number;
  vulnerabilidade_atual: number;
  risco_1w: number;
  vulnerabilidade_1w: number;
  hist_24h: number;
  hist_48h: number;
  hist_7d: number;
  hist_14d: number;
}

export interface ViaturaPos {
  viatura_id: string;
  rota: number[][];
  pontos_cobertos: number;
  cor_tática: number[];
}

export interface FatorRisco {
  fator: string;
  peso_percentual: number;
}

export interface AmeacaEspecifica {
  crime: string;
  vulnerabilidade: number;
  faixa_horario: string;
  qtd: number;
}

export interface OcorrenciaBruta {
  id: string;
  tipo: string;
  data: string;
}

export interface DiagnosticoIA {
  tipologia_sugerida: string;
  fatores_de_risco: FatorRisco[];
  ameacas_especificas?: AmeacaEspecifica[];
  erro?: string;
}

const API_URL = process.env.NEXT_PUBLIC_MOTOR_IA_URL || 'http://127.0.0.1:8000/api';

export function useTacticalData(aisAtivas: string[]) {
  const [dataMalha, setDataMalha] = useState<RiscoHex[]>([]);
  const [poligonosAis, setPoligonosAis] = useState<any[][]>([]);
  const [rotaPatrulha, setRotaPatrulha] = useState<{ frota: ViaturaPos[], minimo_sugerido: number, ideal_sugerido: number }>({ frota: [], minimo_sugerido: 0, ideal_sugerido: 0 });
  const [loadingMapa, setLoadingMapa] = useState(false);
  const [loadingRota, setLoadingRota] = useState(false);
  const [ocorrenciasLocal, setOcorrenciasLocal] = useState<OcorrenciaBruta[]>([]);
  const [loadingOcorrencias, setLoadingOcorrencias] = useState(false);
  
  const [diagnostico, setDiagnostico] = useState<DiagnosticoIA | null>(null);
  const [loadingDiag, setLoadingDiag] = useState(false);

  const limparViaturas = useCallback(() => {
    setRotaPatrulha({ frota: [], minimo_sugerido: 0, ideal_sugerido: 0 });
  }, []);

  useEffect(() => {
    limparViaturas();
  }, [aisAtivas, limparViaturas]);

  // EFEITO PRINCIPAL: Busca simultanea
  useEffect(() => {
    const fetchTudo = async () => {
      if (aisAtivas.length === 0) {
        setDataMalha([]);
        setPoligonosAis([]);
        return;
      }
      setLoadingMapa(true);
      try {
        // 1. Busca a Malha de Inteligência Artificial
        const queryParams = aisAtivas.map(a => `ais=${a}`).join('&');
        const resMalha = await fetch(`${API_URL}/tatico/sugestoes-cameras?${queryParams}`);
        const jsonMalha = await resMalha.json();
        setDataMalha(jsonMalha || []);

        // 2. Busca os Polígonos Reais das Cercas Virtuais
        const promessasPoligonos = aisAtivas.map(async (ais) => {
          try {
            const resCerca = await fetch(`${API_URL}/tatico/cerca/${ais}`);
            const jsonCerca = await resCerca.json();
            const pontos = jsonCerca?.geom?.points || [];
            // O DeckGL exige polígonos no formato [[lng, lat], [lng, lat], ...]
            return pontos.map((p: any) => [p.x, p.y]);
          } catch (e) {
            console.error(`Erro ao buscar borda da ${ais}:`, e);
            return [];
          }
        });
        
        const poligonosEncontrados = await Promise.all(promessasPoligonos);
        // Filtra os que falharam e guarda no estado
        setPoligonosAis(poligonosEncontrados.filter(p => p.length > 0));

      } catch (err) {
        console.error("Erro ao buscar dados:", err);
        setDataMalha([]);
      } finally {
        setLoadingMapa(false);
      }
    };
    fetchTudo();
  }, [aisAtivas]);

  const gerarPontosBase = useCallback(async (qtdViaturas: number) => {
    if (aisAtivas.length === 0) {
      alert("Selecione uma AIS primeiro.");
      return;
    }
    try {
      setLoadingRota(true);
      const queryParams = aisAtivas.map(a => `ais=${a}`).join('&');
      const res = await fetch(`${API_URL}/tatico/pontos-base?qtd_viaturas=${qtdViaturas}&${queryParams}`);
      const json = await res.json();
      setRotaPatrulha(json || { frota: [], minimo_sugerido: 0, ideal_sugerido: 0 });
    } catch (err) {
      console.error(err);
      setRotaPatrulha({ frota: [], minimo_sugerido: 0, ideal_sugerido: 0 });
    } finally {
      setLoadingRota(false);
    }
  }, [aisAtivas]);

  const buscarDiagnostico = useCallback(async (hex_id: string) => {
    setLoadingDiag(true);
    setDiagnostico(null);
    try {
      const res = await fetch(`${API_URL}/tatico/diagnostico-local/${hex_id}`);
      const json = await res.json();
      setDiagnostico(json);
    } catch (err) {
      console.error("Erro ao buscar diagnóstico:", err);
      setDiagnostico({ tipologia_sugerida: "Erro de Comunicação", fatores_de_risco: [] });
    } finally {
      setLoadingDiag(false);
    }
  }, []);

  const buscarOcorrenciasLocal = useCallback(async (hex_id: string) => {
    setLoadingOcorrencias(true);
    try {
      const res = await fetch(`${API_URL}/tatico/ocorrencias-local/${hex_id}`);
      const json = await res.json();
      setOcorrenciasLocal(json || []);
    } catch (err) {
      setOcorrenciasLocal([]);
    } finally {
      setLoadingOcorrencias(false);
    }
  }, []);

  return { 
    dataMalha, 
    poligonosAis,
    rotaPatrulha, 
    loadingMapa, 
    loadingRota, 
    gerarPontosBase, 
    limparViaturas,
    diagnostico,        
    loadingDiag,        
    buscarDiagnostico,
    ocorrenciasLocal, 
    loadingOcorrencias, 
    buscarOcorrenciasLocal
  };
}