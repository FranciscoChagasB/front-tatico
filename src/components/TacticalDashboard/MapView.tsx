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
  poligonosAis?: any[][]; // NOVO: As bordas das AIS
  rota: any;
  mostrarRota: boolean;
  modoMapa: 'risco' | 'vulnerabilidade' | 'previsao' | 'historico';
  periodoHistorico: '24h' | '48h' | '7d' | '14d';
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
          ...prev,
          longitude: lng,
          latitude: lat,
          zoom: zoomFinal,
          transitionDuration: 1000,
          transitionInterpolator: new FlyToInterpolator()
        };
      });
    } catch (e) { }
  }, []);

  useEffect(() => {
    if (focusHexId) voarParaHexagono(focusHexId, 14.5);
  }, [focusHexId, voarParaHexagono]);

  // NOVO: Quando a malha de dados muda (O utilizador clicou em "Confirmar"), calcula o Centro e Voa!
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

      const latDiff = maxLat - minLat;
      const lngDiff = maxLng - minLng;
      const maxDiff = Math.max(latDiff, lngDiff);

      let zoomCalculado = 12;
      if (maxDiff > 0) {
        // Aumentamos o recuo de forma razoável
        zoomCalculado = Math.log2(360 / maxDiff) - 4.5;

        // A MÁGICA: Baixamos o "chão" (mínimo) de 8.0 para 6.5
        // Agora o mapa tem permissão para se afastar muito mais!
        zoomCalculado = Math.min(Math.max(zoomCalculado, 6.5), 11.5);
      }

      setViewState(prev => ({
        ...prev,
        longitude: centerLng,
        latitude: centerLat,
        zoom: zoomCalculado,
        transitionDuration: 1500,
        transitionInterpolator: new FlyToInterpolator()
      }));
    }
  }, [data, focusHexId]);

  const layers = useMemo(() => {
    const list = [];

    // 1. CAMADA DE BORDAS (AIS POLYGONS) - Fica por baixo dos hexágonos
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
          // Cor azul néon vibrante para as fronteiras
          getLineColor: [56, 189, 248, 255],
          getLineWidth: 20, // Linha grossa visível de longe
        })
      );
    }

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
              onHexClick(info.object.hex_id);
            }
          }
        })
      );
    }

    if (mostrarRota && rota?.frota?.length > 0 && modoMapa === 'vulnerabilidade') {
      // 1. Camada de Linhas (O caminho da patrulha)
      list.push(
        new PathLayer({
          id: 'rota-patrulha-linhas',
          data: rota.frota,
          getPath: (d: any) => d.rota, // O array de [[lng, lat], ...]
          getColor: (d: any) => [...d.cor_tática, 200],
          getWidth: 15,
          widthMinPixels: 3,
          rounded: true,
          shadowEnabled: true
        })
      );

      // 2. Camada de Pontos (Marcadores nos vértices da rota)
      list.push(
        new ScatterplotLayer({
          id: 'pontos-rota',
          data: rota.frota.flatMap((v: any) => v.rota.map((p: any) => ({
            pos: p,
            cor: v.cor_tática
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
            return `Clique para Obter Informações\nID: ${object.hex_id.substring(0, 8)}...`;
          }
          return null;
        }}
      >
        <Map mapStyle={MAP_STYLE} reuseMaps />
      </DeckGL>
    </div>
  );
}