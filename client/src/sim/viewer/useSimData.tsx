// client/src/sim/viewer/useSimData.ts
// Fetches registry entries and component instances needed by SimViewer.
// In v1 (dumb viewer): fetches registry from /api/registry, fetches components.md
// as raw text and parses it client-side via parseComponents.
// In v2: instances will come from Intern 2's placement UI state instead.

import { useState, useEffect } from 'react';
import type { ComponentInstance, ComponentRegistryEntry } from '../../../../shared/contracts';
import { parseMdTable } from '../../../../shared/parseMdTable';

interface SimData {
  registry: ComponentRegistryEntry[];
  instances: ComponentInstance[];
  loading: boolean;
  error: string | null;
}

/**
 * @param componentsMdUrl - URL to the components.md file (e.g. '/builds/f450-quad/components.md')
 * @param registryUrl     - Registry API endpoint (e.g. '/api/registry')
 */
export function useSimData(
  componentsMdUrl: string,
  registryUrl = '/api/registry'
): SimData {
  const [state, setState] = useState<SimData>({
    registry: [],
    instances: [],
    loading: true,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [registryRes, mdRes] = await Promise.all([
          fetch(registryUrl),
          fetch(componentsMdUrl),
        ]);

        if (!registryRes.ok) throw new Error(`Registry fetch failed: ${registryRes.status}`);
        if (!mdRes.ok)       throw new Error(`components.md fetch failed: ${mdRes.status}`);

        const registry: ComponentRegistryEntry[] = await registryRes.json();
        const mdText = await mdRes.text();
        const instances = parseComponentsMd(mdText, componentsMdUrl);

        if (!cancelled) {
          setState({ registry, instances, loading: false, error: null });
        }
      } catch (err) {
        if (!cancelled) {
          setState(prev => ({
            ...prev,
            loading: false,
            error: err instanceof Error ? err.message : String(err),
          }));
        }
      }
    }

    load();
    return () => { cancelled = true; };
  }, [componentsMdUrl, registryUrl]);

  return state;
}

// ─── components.md parser ─────────────────────────────────────────────────────
// Mirrors the table format in builds/f450-quad/components.md.
// Intern 2 owns making this general — this is the minimal version for the demo.

function parseComponentsMd(markdown: string, sourceName: string): ComponentInstance[] {
  const rows = parseMdTable(markdown);

  if (rows.length === 0) {
    throw new Error(`[parseComponentsMd] No table rows found in ${sourceName}.`);
  }

  return rows.map((row, idx): ComponentInstance => {
    const instanceId  = row['instance'];
    const componentId = row['type'];
    const mountedOn   = row['mounted_on'];
    const mountPoint  = row['mount_point'];

    if (!instanceId || !componentId) {
      throw new Error(
        `[parseComponentsMd] Row ${idx + 1} in ${sourceName} is missing Instance or Type.`
      );
    }

    const isFreestanding = !mountedOn || mountedOn === '—' || mountedOn === '-';

    if (isFreestanding) {
      return { instanceId, componentId };
    }

    return {
      instanceId,
      componentId,
      mountedOn: {
        hostInstanceId: mountedOn,
        mountPoint: mountPoint ?? '',
      },
    };
  });
}