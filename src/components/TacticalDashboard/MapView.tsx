import React, { useState, useMemo, useCallback, useEffect } from 'react';
import DeckGL from '@deck.gl/react';
import { H3HexagonLayer } from '@deck.gl/geo-layers';
import { ScatterplotLayer, PolygonLayer, PathLayer } from '@deck.gl/layers';
import { FlyToInterpolator } from '@deck.gl/core';
import Map from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { cellToLatLng } from 'h3-js';
import { RiscoHex } from './useTacticalData';

interface MapViewProps {
  data?: RiscoHex[];
  poligonosAis?: any[][];
  rota: any;
  mostrarRota: boolean;
  modoMapa: 'alerta' | 'historico';
  periodoHistorico: '24h' | '7d' | '30d';
  focusHexId?: string | null;
  onHexClick?: (hexId: string) => void;
}

const MAP_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

export default function MapView({
  data = [], poligonosAis = [], rota, mostrarRota, modoMapa, periodoHistorico, focusHexId, onHexClick
}: MapViewProps) {

  const [viewState, setViewState] = useState({
    longitude: -38.5267, latitude: -3.7319, zoom: 12, pitch: 0, bearing: 0,
    transitionDuration: 0, transitionInterpolator: undefined as any
  });

  const voarParaHexagono = useCallback((hex_id: string, zoomNivelBase: number = 14.5) => {
    try {
      const [lat, lng] = cellToLatLng(hex_id);
      setViewState((prev) => {
        const zoomFinal = prev.zoom >= 13.5 ? prev.zoom : zoomNivelBase;
        return {
          ...prev, longitude: lng, latitude: lat, zoom: zoomFinal,
          transitionDuration: 1000, transitionInterpolator: new FlyToInterpolator()
        };
      });
    } catch (e) { }
  }, []);

  useEffect(() => {
    if (focusHexId) voarParaHexagono(focusHexId, 14.5);
  }, [focusHexId, voarParaHexagono]);

  useEffect(() => {
    if (data.length > 0 && !focusHexId) {
      let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
      data.forEach(d => {
        const [lat, lng] = cellToLatLng(d.hex_id);
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
        if (lng < minLng) minLng = lng;
        if (lng > maxLng) maxLng = lng;
      });

      const centerLat = (minLat + maxLat) / 2;
      const centerLng = (minLng + maxLng) / 2;
      const maxDiff = Math.max(maxLat - minLat, maxLng - minLng);

      let zoomCalculado = 12;
      if (maxDiff > 0) {
        zoomCalculado = Math.log2(360 / maxDiff) - 4.5;
        zoomCalculado = Math.min(Math.max(zoomCalculado, 6.5), 11.5);
      }

      setViewState(prev => ({
        ...prev, longitude: centerLng, latitude: centerLat, zoom: zoomCalculado,
        transitionDuration: 1500, transitionInterpolator: new FlyToInterpolator()
      }));
    }
  }, [data, focusHexId]);

  const layers = useMemo(() => {
    const list = [];

    if (poligonosAis && poligonosAis.length > 0) {
      list.push(
        new PolygonLayer({
          id: 'ais-borders',
          data: poligonosAis,
          pickable: false,
          stroked: true,
          filled: false,
          lineWidthMinPixels: 2,
          getPolygon: (d: any) => d,
          getLineColor: [56, 189, 248, 255],
          getLineWidth: 20,
        })
      );
    }

    const getHexColor = (nivel: number): [number, number, number, number] => {
      if (nivel >= 5) return [225, 29, 72, 230];   // Nível 5: Carmesim (Crítico)
      if (nivel === 4) return [249, 115, 22, 200]; // Nível 4: Laranja/Fogo
      if (nivel === 3) return [234, 179, 8, 180];  // Nível 3: Amarelo
      if (nivel === 2) return [56, 189, 248, 150]; // Nível 2: Azul Claro (Térmico Baixo)
      return [34, 197, 94, 50];                    // Nível 1: Verde Translúcido
    };

   const getNivelHistorico = (contagem: number, periodo: string) => {
        if (periodo === '24h') {
            if (contagem >= 3) return 5; // 3+ Ocorrências
            if (contagem >= 2) return 4; // 2 Ocorrências
            if (contagem >= 1) return 3; // 1 Ocorrência
            // Nível 2 omitido para simplificar a escala de 24h
            return 1;                    // Sem Ocorrências
        }
        if (periodo === '7d') {
            if (contagem >= 10) return 5; // 10+ Ocorrências
            if (contagem >= 5) return 4;  // 5 a 9 Ocorrências
            if (contagem >= 3) return 3;  // 3 a 4 Ocorrências
            if (contagem >= 1) return 2;  // 1 a 2 Ocorrências
            return 1;                     // Sem Ocorrências
        }
        // Para 30 dias
        if (contagem >= 25) return 5; // 25+ Ocorrências
        if (contagem >= 15) return 4; // 15 a 24 Ocorrências
        if (contagem >= 5) return 3;  // 5 a 14 Ocorrências
        if (contagem >= 2) return 2;  // 2 a 4 Ocorrências
        return 1;                   
    }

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
          getFillColor: (d: any) => {
            if (modoMapa === 'alerta') return getHexColor(d.nivel_prioridade);
            const contagem = d[`hist_${periodoHistorico}` as keyof RiscoHex] as number;
            return getHexColor(getNivelHistorico(contagem, periodoHistorico));
          },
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
              onHexClick(info.object.hex_id);
            }
          }
        })
      );
    }

    // Camada de Rota da Viatura
    if (mostrarRota && rota?.frota?.length > 0) {
      list.push(
        new PathLayer({
          id: 'rota-patrulha-linhas',
          data: rota.frota,
          getPath: (d: any) => d.rota,
          // Se a cor_tática não vier do back, usa um ciano fixo para todas
          getColor: (d: any) => d.cor_tática ? [...d.cor_tática, 200] : [6, 182, 212, 200],
          getWidth: 15,
          widthMinPixels: 3,
          rounded: true,
          shadowEnabled: true
        })
      );

      list.push(
        new ScatterplotLayer({
          id: 'pontos-rota',
          data: rota.frota.flatMap((v: any) => v.rota.map((p: any) => ({
            pos: p,
            cor: v.cor_tática || [6, 182, 212]
          }))),
          getPosition: (d: any) => d.pos,
          getFillColor: (d: any) => [d.cor[0], d.cor[1], d.cor[2], 255] as [number, number, number, number],
          getRadius: 100,
          radiusMinPixels: 4
        })
      );
    }

    return list;
  }, [data, poligonosAis, rota, mostrarRota, modoMapa, periodoHistorico, focusHexId, onHexClick]);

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
            return `Score Tático: ${object.score_tatico?.toFixed(1)}\nCrimes Previstos (48h): ${object.crimes_previstos_48h?.toFixed(1)}\nStatus: ${object.status}`;
          }
          return null;
        }}
      >
        <Map mapStyle={MAP_STYLE} reuseMaps />
      </DeckGL>
    </div>
  );
}