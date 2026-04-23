import { useState, useEffect, useCallback } from 'react';

export interface RiscoHex {
  hex_id: string;
  peso_cobertura: number;
  nivel_prioridade: number;
  status: string;
  score_tatico: number;
  crimes_previstos_48h: number;
  alvo_principal: string;
  densidade_historica: number;
  hist_24h: number;
  hist_7d: number;
  hist_30d: number;
}

export interface ViaturaPos {
  viatura_id: string;
  foco_especializado: string;
  ais: string;
  rota: number[][];
  qtd_pontos: number;
  distancia_total_km: number;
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
  const [rotaPatrulha, setRotaPatrulha] = useState<{ frota: ViaturaPos[] }>({ frota: [] });
  const [loadingMapa, setLoadingMapa] = useState(false);
  const [loadingRota, setLoadingRota] = useState(false);
  const [ocorrenciasLocal, setOcorrenciasLocal] = useState<OcorrenciaBruta[]>([]);
  const [loadingOcorrencias, setLoadingOcorrencias] = useState(false);
  
  const [diagnostico, setDiagnostico] = useState<DiagnosticoIA | null>(null);
  const [loadingDiag, setLoadingDiag] = useState(false);

  const limparViaturas = useCallback(() => {
    setRotaPatrulha({ frota: [] });
  }, []);

  useEffect(() => {
    limparViaturas();
  }, [aisAtivas, limparViaturas]);

  useEffect(() => {
    const fetchTudo = async () => {
      if (aisAtivas.length === 0) {
        setDataMalha([]);
        setPoligonosAis([]);
        return;
      }
      setLoadingMapa(true);
      try {
        const queryParams = aisAtivas.map(a => `ais=${a}`).join('&');
        const resMalha = await fetch(`${API_URL}/tatico/sugestoes-cameras?${queryParams}`);
        const jsonMalha = await resMalha.json();
        setDataMalha(jsonMalha || []);

        const promessasPoligonos = aisAtivas.map(async (ais) => {
          try {
            const resCerca = await fetch(`${API_URL}/tatico/cerca/${ais}`);
            const jsonCerca = await resCerca.json();
            const pontos = jsonCerca?.geom?.points || [];
            return pontos.map((p: any) => [p.x, p.y]);
          } catch (e) {
            return [];
          }
        });
        
        const poligonosEncontrados = await Promise.all(promessasPoligonos);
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

  const gerarPontosBase = useCallback(async (frotaConfig: string[], distanciaMaxKm: number) => {
    if (aisAtivas.length === 0) {
      alert("Selecione uma AIS primeiro.");
      return;
    }
    if (frotaConfig.length === 0) {
      alert("Adicione pelo menos uma viatura na frota.");
      return;
    }

    try {
      setLoadingRota(true);
      
      // Constrói o exército! Mapeia cada foco selecionado pelo utilizador para uma viatura e distribui nas AIS ativas
      const viaturasPayload = frotaConfig.map((foco, index) => {
        const aisAlvo = aisAtivas[index % aisAtivas.length]; // Distribui de forma circular caso haja mais viaturas que AIS
        return {
          id_manual: `VTR-TÁTICA-${(index + 1).toString().padStart(2, '0')}`,
          tipo_crime_foco: foco,
          ais_alocada: aisAlvo
        };
      });

      const payload = {
        viaturas: viaturasPayload,
        distancia_max_km: distanciaMaxKm
      };

      const res = await fetch(`${API_URL}/tatico/pontos-base`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const json = await res.json();
      setRotaPatrulha(json || { frota: [] });
    } catch (err) {
      console.error(err);
      setRotaPatrulha({ frota: [] });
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
      setDiagnostico({ tipologia_sugerida: "Erro de Comunicação", fatores_de_risco: [] });
    } finally {
      setLoadingDiag(false);
    }
  }, []);

  const buscarOcorrenciasLocal = useCallback(async (hex_id: string, periodo: string = '7d') => {
    setLoadingOcorrencias(true);
    try {
      const res = await fetch(`${API_URL}/tatico/ocorrencias-local/${hex_id}?periodo=${periodo}`);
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