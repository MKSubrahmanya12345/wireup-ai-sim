// client/src/sim/viewer/SimViewer.tsx
// v2: TelemetryClient wired. Renders live telemetry from Intern 1's sim backend.
// Falls back to stub RPM automatically if the backend isn't connected yet.

import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { ComponentRenderer } from './ComponentRenderer';
import { AnimationDriver } from './AnimationDriver';
import { TelemetryClient } from './TelemetryClient';
import type { SimStatus } from './TelemetryClient';
import type { TelemetrySnapshot, ComponentInstance, ComponentRegistryEntry } from '../../../../shared/contracts';

interface SimViewerProps {
  registry: ComponentRegistryEntry[];
  instances: ComponentInstance[];
  /** Socket.IO server URL — defaults to same origin */
  serverUrl?: string;
  className?: string;
}

const STATUS_COLOUR: Record<SimStatus, string> = {
  disconnected: '#888',
  connecting:   '#f0a500',
  ready:        '#00e676',
  error:        '#ff1744',
};

export function SimViewer({
  registry,
  instances,
  serverUrl = '',
  className,
}: SimViewerProps) {
  const mountRef  = useRef<HTMLDivElement>(null);
  const driverRef = useRef<AnimationDriver | null>(null);
  const clientRef = useRef<TelemetryClient | null>(null);

  const [simStatus, setSimStatus]   = useState<SimStatus>('disconnected');
  const [telemetry, setTelemetry]   = useState<TelemetrySnapshot | null>(null);
  const [throttle, setThrottle]     = useState(0);
  const [simError, setSimError]     = useState<string | null>(null);

  // Three.js setup
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0d0d);
    scene.fog = new THREE.Fog(0x0d0d0d, 3, 10);

    const camera = new THREE.PerspectiveCamera(60, mount.clientWidth / mount.clientHeight, 0.01, 100);
    camera.position.set(0.4, 0.3, 0.6);
    camera.lookAt(0, 0, 0);

    const threeRenderer = new THREE.WebGLRenderer({ antialias: true });
    threeRenderer.setPixelRatio(window.devicePixelRatio);
    threeRenderer.setSize(mount.clientWidth, mount.clientHeight);
    threeRenderer.shadowMap.enabled = true;
    threeRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(threeRenderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.4));
    const sun = new THREE.DirectionalLight(0xffffff, 1.2);
    sun.position.set(1, 2, 1);
    sun.castShadow = true;
    scene.add(sun);
    scene.add(new THREE.GridHelper(2, 20, 0x333333, 0x222222));

    const controls = new OrbitControls(camera, threeRenderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.1;
    controls.maxDistance = 10;
    controls.target.set(0, 0.05, 0);

    const componentRenderer = new ComponentRenderer(scene, registry);
    const animationDriver   = new AnimationDriver(componentRenderer);
    driverRef.current = animationDriver;

    componentRenderer.loadAll(instances).catch(err =>
      console.error('[SimViewer] GLB load error:', err)
    );

    let animId: number;
    let lastTime = performance.now();

    function animate() {
      animId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt  = Math.min((now - lastTime) / 1000, 0.05);
      lastTime  = now;
      controls.update();
      animationDriver.tick(dt);
      threeRenderer.render(scene, camera);
    }
    animate();

    const onResize = () => {
      if (!mount) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      threeRenderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      componentRenderer.dispose();
      threeRenderer.dispose();
      if (mount.contains(threeRenderer.domElement)) {
        mount.removeChild(threeRenderer.domElement);
      }
    };
  }, [registry, instances]);

  // TelemetryClient — runs after driver is mounted
  useEffect(() => {
    if (!driverRef.current) return;

    const client = new TelemetryClient(serverUrl, driverRef.current, {
      onStatusChange: setSimStatus,
      onTelemetry:    setTelemetry,
      onSimError:     setSimError,
    });

    client.connect();
    clientRef.current = client;

    return () => {
      client.disconnect();
      clientRef.current = null;
    };
  }, [serverUrl]);

  const handleThrottleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFloat(e.target.value);
    setThrottle(value);
    clientRef.current?.sendThrottle(value);
  }, []);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }} className={className}>

      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />

      <div style={HUD_STYLE}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: STATUS_COLOUR[simStatus] }} />
          <span style={{ color: '#ccc', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1 }}>
            {simStatus}
          </span>
        </div>

        {simError && (
          <div style={{ color: '#ff1744', fontSize: 11, marginBottom: 8 }}>
            {simError}
          </div>
        )}

        {telemetry && (
          <div style={{ fontFamily: 'monospace', fontSize: 11, color: '#aaa', lineHeight: 1.6 }}>
            <div>pos   {fmtVec3(telemetry.frame.position)}</div>
            <div>accel {fmtVec3(telemetry.imu.accel)}</div>
            <div>gyro  {fmtVec3(telemetry.imu.gyro)}</div>
            <div>rpm   {telemetry.motors.map(m => m.rpm.toFixed(0)).join(' / ')}</div>
          </div>
        )}

        <div style={{ marginTop: 12 }}>
          <label style={{ color: '#888', fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 }}>
            Throttle {(throttle * 100).toFixed(0)}%
          </label>
          <input
            type="range"
            min={0} max={1} step={0.01}
            value={throttle}
            onChange={handleThrottleChange}
            style={{ width: '100%', marginTop: 4 }}
            disabled={simStatus !== 'ready'}
          />
        </div>
      </div>

    </div>
  );
}

function fmtVec3(v: [number, number, number]): string {
  return v.map(n => n.toFixed(3)).join('  ');
}

const HUD_STYLE: React.CSSProperties = {
  position:      'absolute',
  top:           12,
  left:          12,
  background:    'rgba(0,0,0,0.65)',
  backdropFilter: 'blur(6px)',
  border:        '1px solid rgba(255,255,255,0.08)',
  borderRadius:  6,
  padding:       '10px 14px',
  minWidth:      200,
  pointerEvents: 'auto',
};