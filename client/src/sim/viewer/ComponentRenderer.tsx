// client/src/sim/viewer/ComponentRenderer.ts
// Loads GLB models for each ComponentInstance and positions them in the Three.js scene.
// Resolves mount-point transforms by walking the instance tree (host → child).
// Does NOT animate — that's AnimationDriver.ts.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import type { ComponentInstance, ComponentRegistryEntry } from '../../../../shared/contracts';

export interface RenderedInstance {
  instanceId: string;
  root: THREE.Group;
  modelType: string;
}

export class ComponentRenderer {
  private scene: THREE.Scene;
  private loader: GLTFLoader;
  private registry: Map<string, ComponentRegistryEntry>;
  private rendered: Map<string, RenderedInstance> = new Map();

  constructor(scene: THREE.Scene, registry: ComponentRegistryEntry[]) {
    this.scene = scene;
    this.loader = new GLTFLoader();
    this.registry = new Map(registry.map(e => [e.componentId, e]));
  }

  /**
   * Load and place all instances. Call once after registry + instances are available.
   * Resolves mount-point chains — children are positioned relative to their host.
   */
  async loadAll(instances: ComponentInstance[]): Promise<void> {
    // Load all GLBs in parallel
    await Promise.all(instances.map(inst => this.loadOne(inst)));

    // Second pass: apply mount-point transforms now that all meshes exist
    for (const inst of instances) {
      this.applyTransform(inst, instances);
    }
  }

  /** Get a rendered instance by ID — used by AnimationDriver to grab prop/frame meshes. */
  get(instanceId: string): RenderedInstance | undefined {
    return this.rendered.get(instanceId);
  }

  /** Remove all rendered meshes from the scene. */
  dispose(): void {
    for (const ri of this.rendered.values()) {
      this.scene.remove(ri.root);
      ri.root.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach(m => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    }
    this.rendered.clear();
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  private async loadOne(inst: ComponentInstance): Promise<void> {
    const entry = this.registry.get(inst.componentId);
    if (!entry) {
      console.warn(`[ComponentRenderer] No registry entry for componentId "${inst.componentId}" (instance "${inst.instanceId}") — skipping.`);
      return;
    }

    const gltf = await this.loader.loadAsync(entry.glbPath).catch(err => {
      console.error(`[ComponentRenderer] Failed to load GLB for "${inst.instanceId}" from "${entry.glbPath}":`, err);
      return null;
    });

    const root = new THREE.Group();
    root.name = inst.instanceId;

    if (gltf) {
      root.add(gltf.scene);
    } else {
      // Fallback placeholder so the scene isn't just empty on load failure
      root.add(this.makePlaceholder(entry.modelType));
    }

    this.scene.add(root);
    this.rendered.set(inst.instanceId, { instanceId: inst.instanceId, root, modelType: entry.modelType });
  }

  private applyTransform(inst: ComponentInstance, allInstances: ComponentInstance[]): void {
    const ri = this.rendered.get(inst.instanceId);
    if (!ri) return;

    if (inst.mountedOn) {
      const { hostInstanceId, mountPoint } = inst.mountedOn;
      const hostRi = this.rendered.get(hostInstanceId);

      if (!hostRi) {
        console.warn(`[ComponentRenderer] Host "${hostInstanceId}" not rendered yet for instance "${inst.instanceId}".`);
        return;
      }

      const hostEntry = this.getEntryForInstance(hostInstanceId, allInstances);
      const mp = hostEntry?.mountPoints?.find(m => m.name === mountPoint);

      if (!mp) {
        console.warn(`[ComponentRenderer] Mount point "${mountPoint}" not found on host "${hostInstanceId}" — placing at host origin.`);
        hostRi.root.add(ri.root);
        return;
      }

      // Position relative to host
      ri.root.position.set(...mp.positionLocal);
      if (mp.rotationLocal) {
        ri.root.quaternion.set(
          mp.rotationLocal[0],
          mp.rotationLocal[1],
          mp.rotationLocal[2],
          mp.rotationLocal[3],
        );
      }

      // Reparent: child mesh sits under host in scene graph
      hostRi.root.add(ri.root);
      this.scene.remove(ri.root); // remove top-level entry added during loadOne

    } else if (inst.transformLocal) {
      const { position, rotation } = inst.transformLocal;
      ri.root.position.set(...position);
      if (rotation) {
        ri.root.quaternion.set(rotation[0], rotation[1], rotation[2], rotation[3]);
      }
    }
    // else: freestanding with no transform → stays at origin, acceptable for v1
  }

  private getEntryForInstance(
    instanceId: string,
    allInstances: ComponentInstance[]
  ): ComponentRegistryEntry | undefined {
    const inst = allInstances.find(i => i.instanceId === instanceId);
    return inst ? this.registry.get(inst.componentId) : undefined;
  }

  private makePlaceholder(modelType: string): THREE.Mesh {
    const geo = new THREE.BoxGeometry(0.05, 0.05, 0.05);
    const mat = new THREE.MeshStandardMaterial({ color: 0xff00ff, wireframe: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `placeholder_${modelType}`;
    return mesh;
  }
}