import React, { useState, useMemo, useCallback, useEffect } from 'react';
import DeckGL from '@deck.gl/react';
import { H3HexagonLayer } from '@deck.gl/geo-layers';
import { ScatterplotLayer } from '@deck.gl/layers';
import { FlyToInterpolator } from '@deck.gl/core';
import Map from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { cellToLatLng } from 'h3-js';
import { RiscoHex } from './useTacticalData';

interface MapViewProps {
  data?: RiscoHex[];
  rota: any;
  mostrarRota: boolean;
  modoMapa: 'risco' | 'vulnerabilidade' | 'previsao' | 'historico';
  periodoHistorico: '24h' | '48h' | '7d' | '14d';
  focusHexId?: string | null;
  onHexClick?: (hexId: string) => void;
}

const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

export default function MapView({ 
  data = [], rota, mostrarRota, modoMapa, periodoHistorico, focusHexId, onHexClick 
}: MapViewProps) {
  
  const [viewState, setViewState] = useState({
    longitude: -38.5267, latitude: -3.7319, zoom: 12, pitch: 0, bearing: 0,
    transitionDuration: 0, transitionInterpolator: undefined as any
  });

  // A MÁGICA DA CÂMARA ATUALIZADA
  const voarParaHexagono = useCallback((hex_id: string, zoomNivelBase: number = 14.5) => {
    try {
      const [lat, lng] = cellToLatLng(hex_id);
      
      setViewState((prev) => {
        // Se a câmara já estiver com um zoom bom (maior que 13.5), mantemos o zoom
        // atual do utilizador e apenas "arrastamos" a câmara para o lado.
        // Se estiver muito longe, damos zoom in até ao nível 14.5 (mais suave que o antigo 16).
        const zoomFinal = prev.zoom >= 13.5 ? prev.zoom : zoomNivelBase;

        return {
          ...prev,
          longitude: lng,
          latitude: lat,
          zoom: zoomFinal,
          transitionDuration: 1000, // Transição mais rápida (1 segundo)
          transitionInterpolator: new FlyToInterpolator()
        };
      });
    } catch (e) {}
  }, []);

  useEffect(() => { 
    // Quando o Painel Lateral ou o Clique muda o Foco, a câmara voa para o nível 14.5
    if (focusHexId) voarParaHexagono(focusHexId, 14.5); 
  }, [focusHexId, voarParaHexagono]);

  const layers = useMemo(() => {
    const list = [];

    const getDadosDecisao = (d: RiscoHex) => {
      if (modoMapa === 'historico') {
        const contagem = d[`hist_${periodoHistorico}` as keyof RiscoHex] as number;
        if (contagem >= 5) return { valor: contagem, nivel: 5 };
        if (contagem >= 3) return { valor: contagem, nivel: 4 };
        if (contagem >= 2) return { valor: contagem, nivel: 3 };
        if (contagem >= 1) return { valor: contagem, nivel: 2 };
        return { valor: 0, nivel: 1 };
      }
      
      let score = 0;
      if (modoMapa === 'risco') score = d.risco_atual;
      else if (modoMapa === 'vulnerabilidade') score = d.vulnerabilidade_atual;
      else if (modoMapa === 'previsao') score = d.risco_1w;

      let nivel = 1;
      if (score >= 70) nivel = 5;
      else if (score >= 50) nivel = 4;
      else if (score >= 30) nivel = 3;
      else if (score >= 15) nivel = 2;
      
      return { valor: score, nivel };
    };

    const getHexColor = (nivel: number): [number, number, number, number] => {
      if (nivel === 5) return [159, 18, 57, 220];      
      if (nivel === 4) return [239, 68, 68, 200];      
      if (nivel === 3) return [249, 115, 22, 180];     
      if (nivel === 2) return [234, 179, 8, 150];      
      return [34, 197, 94, 50];                        
    };

    if (data?.length > 0) {
      list.push(
        new H3HexagonLayer({
          id: 'h3-layer',
          data,
          pickable: true,
          extruded: false,
          stroked: true,
          filled: true,
          getHexagon: (d: any) => d.hex_id,
          getFillColor: (d: any) => getHexColor(getDadosDecisao(d).nivel),
          
          getLineColor: (d: any) => d.hex_id === focusHexId ? [255, 255, 255, 255] : [255, 255, 255, 15],
          getLineWidth: (d: any) => d.hex_id === focusHexId ? 3 : 1,
          lineWidthUnits: 'pixels',
          lineWidthMinPixels: 1,
          
          updateTriggers: { 
            getFillColor: [modoMapa, periodoHistorico],
            getLineColor: [focusHexId],
            getLineWidth: [focusHexId]
          },
          onClick: (info: any) => {
            if (info.object?.hex_id && onHexClick) {
              // Apenas avisa o Dashboard. O useEffect lá em cima toma conta do voo!
              onHexClick(info.object.hex_id); 
            }
          }
        })
      );
    }

    if (mostrarRota && rota?.frota?.length > 0 && modoMapa === 'vulnerabilidade') {
      list.push(
        new ScatterplotLayer({
          id: 'raio-viatura',
          data: rota.frota,
          getPosition: (d: any) => [d.lon, d.lat],
          getFillColor: (d: any): [number,number,number,number] => [d.cor_tática[0], d.cor_tática[1], d.cor_tática[2], 30], 
          getLineColor: (d: any): [number,number,number,number] => [d.cor_tática[0], d.cor_tática[1], d.cor_tática[2], 200], 
          getRadius: 400,
          stroked: true,
          lineWidthMinPixels: 2,
        })
      );
    }

    return list;
  }, [data, rota, mostrarRota, modoMapa, periodoHistorico, focusHexId, onHexClick]);

  return (
    <div className="relative w-full h-full bg-[#0d1117]">
      <DeckGL
        viewState={viewState}
        onViewStateChange={({ viewState }) => setViewState(viewState as any)}
        controller={true}
        layers={layers}
        getTooltip={({ object }: any) => {
          if (!object) return null;
          if (object.hex_id) {
            return `Clique para Obter Informações\nID: ${object.hex_id.substring(0,8)}...`;
          }
          return null;
        }}
      >
        <Map mapStyle={MAP_STYLE} reuseMaps />
      </DeckGL>
    </div>
  );
}