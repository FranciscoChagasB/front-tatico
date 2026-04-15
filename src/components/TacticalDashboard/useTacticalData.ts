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
  rua_recomendada: string;
  lat: number;
  lon: number;
  pontos_cobertos: number;
  cor_tática: number[];
}

export interface FatorRisco {
  fator: string;
  peso_percentual: number;
}

export interface DiagnosticoIA {
  tipologia_sugerida: string;
  fatores_de_risco: FatorRisco[];
  erro?: string;
}

const API_URL = process.env.NEXT_PUBLIC_MOTOR_IA_URL || 'http://127.0.0.1:8000/api';

export function useTacticalData(aisAtivas: string[]) {
  const [dataMalha, setDataMalha] = useState<RiscoHex[]>([]);
  const [rotaPatrulha, setRotaPatrulha] = useState<{ frota: ViaturaPos[], minimo_sugerido: number, ideal_sugerido: number }>({ frota: [], minimo_sugerido: 0, ideal_sugerido: 0 });
  const [loadingMapa, setLoadingMapa] = useState(false);
  const [loadingRota, setLoadingRota] = useState(false);
  
  const [diagnostico, setDiagnostico] = useState<DiagnosticoIA | null>(null);
  const [loadingDiag, setLoadingDiag] = useState(false);

  const limparViaturas = useCallback(() => {
    setRotaPatrulha({ frota: [], minimo_sugerido: 0, ideal_sugerido: 0 });
  }, []);

  useEffect(() => {
    limparViaturas();
  }, [aisAtivas, limparViaturas]);

  useEffect(() => {
    const fetchMapa = async () => {
      if (aisAtivas.length === 0) {
        setDataMalha([]);
        return;
      }
      setLoadingMapa(true);
      try {
        const queryParams = aisAtivas.map(a => `ais=${a}`).join('&');
        const res = await fetch(`${API_URL}/tatico/sugestoes-cameras?${queryParams}`);
        const json = await res.json();
        setDataMalha(json || []);
      } catch (err) {
        console.error("Erro ao buscar I.A.:", err);
        setDataMalha([]);
      } finally {
        setLoadingMapa(false);
      }
    };
    fetchMapa();
  }, [aisAtivas]);

  const gerarPontosBase = useCallback(async (qtdViaturas: number) => {
    if (aisAtivas.length === 0) {
      alert("⚠️ Selecione uma AIS primeiro.");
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

  return { 
    dataMalha, 
    rotaPatrulha, 
    loadingMapa, 
    loadingRota, 
    gerarPontosBase, 
    limparViaturas,
    diagnostico, 
    loadingDiag,  
    buscarDiagnostico 
  };
}