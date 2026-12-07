import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Float, Html, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { LAB_PROJECTS, LabProject, PROFILE } from '../data/portfolioData';
import { soundEngine } from '../utils/soundEngine';
import {
  AnimatedRobotMascot,
  BrunoRoverWorldChapter3D,
  DriveControlState,
} from './DriveWorldComponents';

export type CyberFocusKey = 'desk' | 'radar' | 'server' | 'dish' | 'bot' | null;

interface Unified3DStageProps {
  theme: 'light' | 'dark';
  cyberFocusKey: CyberFocusKey;
  onSelectCyberFocus: (key: CyberFocusKey, label?: string) => void;
  focusedDomainIdx: number;
  onSelectDomain: (idx: number) => void;
  onOpenLab: (lab: LabProject) => void;
  driveControlsRef: React.MutableRefObject<DriveControlState>;
  autopilotTarget: { x: number; z: number } | null;
  activeDriveZone: string;
  onDriveZoneEnter: (zoneId: string) => void;
  onAutopilotArrive: () => void;
}

const GOLD = '#b98a3d';
const GOLD_LIGHT = '#dec89f';
const CYBER_ACCENT = '#38bdf8';

const CYBER_CAMERA_TARGETS: Record<
  Exclude<CyberFocusKey, null>,
  { pos: [number, number, number]; look: [number, number, number] }
> = {
  desk: { pos: [-0.9, 2.05, 3.3], look: [-0.15, 0.9, -0.25] },
  radar: { pos: [2.85, 1.85, 2.55], look: [0.85, 0.85, -0.15] },
  server: { pos: [-3.35, 1.95, 2.15], look: [-1.75, 0.45, -0.55] },
  dish: { pos: [3.4, 2.0, 1.95], look: [1.8, 0.45, -0.65] },
  bot: { pos: [3.2, 1.85, 3.1], look: [2.05, 0.95, 0.95] },
};

function useGlobalPointer() {
  const pointerRef = useRef({ x: 0.1, y: 0.05 });
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);
  return pointerRef;
}

function chapterWeight(p: number, inStart: number, inEnd: number, outStart: number, outEnd: number): number {
  const enter = THREE.MathUtils.smoothstep(p, inStart, inEnd);
  const exit = 1 - THREE.MathUtils.smoothstep(p, outStart, outEnd);
  return Math.min(enter, exit);
}

// === GLOBAL GPU-DRIVEN GLSL RIBBON PARTICLE FIELD ===
const RibbonParticleField: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ scrollRef, pointerRef }) => {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const { positions, offsets, bands } = useMemo(() => {
    const count = 1100;
    const pos = new Float32Array(count * 3);
    const off = new Float32Array(count);
    const bnd = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 6;
      const band = i % 3;
      const spread = (Math.random() - 0.5) * 2.8;
      pos[i * 3 + 0] = (Math.random() - 0.5) * 18;
      pos[i * 3 + 1] = Math.sin(t + band * 2.1) * 2.2 + spread;
      pos[i * 3 + 2] = -2.5 - Math.random() * 8.5;
      off[i] = Math.random() * 100;
      bnd[i] = band / 2;
    }
    return { positions: pos, offsets: off, bands: bnd };
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uCyberMix: { value: 0 },
    }),
    []
  );

  useFrame(({ clock }) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    matRef.current.uniforms.uMouse.value.x = THREE.MathUtils.lerp(
      matRef.current.uniforms.uMouse.value.x,
      pointerRef.current.x * 5.2,
      0.08
    );
    matRef.current.uniforms.uMouse.value.y = THREE.MathUtils.lerp(
      matRef.current.uniforms.uMouse.value.y,
      pointerRef.current.y * 3.2,
      0.08
    );
    const p = scrollRef.current;
    const cyber = chapterWeight(p, 0.5, 1.0, 2.5, 3.3);
    matRef.current.uniforms.uCyberMix.value = THREE.MathUtils.lerp(
      matRef.current.uniforms.uCyberMix.value,
      cyber,
      0.08
    );
  });

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={positions.length / 3} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-aOffset" count={offsets.length} array={offsets} itemSize={1} />
        <bufferAttribute attach="attributes-aBand" count={bands.length} array={bands} itemSize={1} />
      </bufferGeometry>
      <shaderMaterial
        ref={matRef}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={uniforms}
        vertexShader={`
          uniform float uTime;
          uniform vec2 uMouse;
          attribute float aOffset;
          attribute float aBand;
          varying float vAlpha;
          varying float vBand;

          void main() {
            vec3 pos = position;
            float wave = sin(uTime * 0.42 + aOffset + pos.x * 0.35);
            pos.y += wave * 0.48;
            pos.x += cos(uTime * 0.28 + aOffset) * 0.25;

            float d = distance(pos.xy, uMouse);
            if (d < 2.8) {
              vec2 push = normalize(pos.xy - uMouse + vec2(0.0001));
              float force = (2.8 - d) / 2.8;
              pos.xy += push * force * force * 1.15;
              pos.z += force * 0.6;
            }

            vec4 mv = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp((22.0 / -mv.z) * (0.75 + 0.45 * sin(uTime * 1.3 + aOffset)), 1.5, 8.0);
            vAlpha = 0.2 + 0.26 * (0.5 + 0.5 * sin(uTime * 0.9 + aOffset));
            vBand = aBand;
          }
        `}
        fragmentShader={`
          uniform float uCyberMix;
          varying float vAlpha;
          varying float vBand;

          void main() {
            vec2 uv = gl_PointCoord - vec2(0.5);
            float dist = length(uv);
            if (dist > 0.5) discard;
            float glow = smoothstep(0.5, 0.06, dist);

            vec3 goldWarm = vec3(0.725, 0.541, 0.239);
            vec3 goldPale = vec3(0.871, 0.784, 0.624);
            vec3 cyberBlue = vec3(0.22, 0.74, 0.97);

            vec3 base = mix(goldWarm, goldPale, vBand);
            vec3 finalCol = mix(base, cyberBlue, uCyberMix * step(0.65, vBand) * 0.65);
            gl_FragColor = vec4(finalCol, glow * vAlpha);
          }
        `}
      />
    </points>
  );
};

// === ACT I: PORTRAIT (KEPT SAFE — STEADY WARMLY LIT SCULPTED 3D PORTRAIT + OPTICAL GLASS ORBS) ===
const PortraitChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ scrollRef, pointerRef }) => {
  const groupRef = useRef<THREE.Group>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const cursorLightRef = useRef<THREE.PointLight>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const meridianRef = useRef<THREE.Mesh>(null);
  const ticksRef = useRef<THREE.Group>(null);
  const glassOrbsRef = useRef<Array<THREE.Mesh | null>>([]);
  const baseLightRef = useRef<THREE.AmbientLight>(null);
  const frontLightRef = useRef<THREE.DirectionalLight>(null);

  const [albedoTex, depthTex, normalTex] = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const albedo = loader.load('./portrait/albedo.png');
    albedo.colorSpace = THREE.SRGBColorSpace;
    const depth = loader.load('./portrait/depth.png');
    const normal = loader.load('./portrait/normal.png');
    return [albedo, depth, normal];
  }, []);

  const tickAngles = useMemo(() => Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2), []);
  const glassOrbs = useMemo(
    () => [
      { pos: [1.62, 0.92, 0.42] as [number, number, number], r: 0.24, speed: 0.85 },
      { pos: [-1.46, 0.98, 0.36] as [number, number, number], r: 0.17, speed: 1.15 },
      { pos: [1.48, -0.78, 0.48] as [number, number, number], r: 0.2, speed: 0.95 },
    ],
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = scrollRef.current;
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    const fade = 1 - THREE.MathUtils.smoothstep(p, 0.16, 0.56);
    const visible = fade > 0.01;

    if (groupRef.current) {
      groupRef.current.visible = visible;
      groupRef.current.rotation.set(0, 0, 0);
      groupRef.current.position.set(0.62, -0.34 + (1 - fade) * 0.65, -(1 - fade) * 1.8);
      const sc = 0.88 * (1 - (1 - fade) * 0.16);
      groupRef.current.scale.set(sc, sc, sc);
    }

    if (matRef.current) {
      matRef.current.opacity = fade;
    }

    if (baseLightRef.current) baseLightRef.current.intensity = 1.12 * fade;
    if (frontLightRef.current) frontLightRef.current.intensity = 1.05 * fade;

    if (cursorLightRef.current) {
      cursorLightRef.current.intensity = 2.25 * fade;
      cursorLightRef.current.position.x = THREE.MathUtils.lerp(
        cursorLightRef.current.position.x,
        0.62 + px * 2.2,
        0.1
      );
      cursorLightRef.current.position.y = THREE.MathUtils.lerp(
        cursorLightRef.current.position.y,
        0.12 + py * 1.4,
        0.1
      );
      cursorLightRef.current.position.z = 2.4;
    }

    if (haloRef.current) {
      haloRef.current.rotation.z = t * 0.14;
      const mat = haloRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.58 * fade;
      const hs = 1 + (1 - fade) * 0.85;
      haloRef.current.scale.set(hs, hs, 1);
    }

    if (meridianRef.current) {
      meridianRef.current.rotation.z = -t * 0.09;
      meridianRef.current.rotation.x = 0.35 + Math.sin(t * 0.35) * 0.08 + py * 0.06;
      meridianRef.current.rotation.y = -0.25 + px * 0.06;
      const mat = meridianRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.35 * fade;
    }

    if (ticksRef.current) ticksRef.current.rotation.z = t * 0.06;

    glassOrbsRef.current.forEach((orb, idx) => {
      if (!orb) return;
      const spec = glassOrbs[idx];
      orb.position.x = THREE.MathUtils.lerp(orb.position.x, spec.pos[0] + px * (0.24 - idx * 0.04), 0.08);
      orb.position.y = THREE.MathUtils.lerp(
        orb.position.y,
        spec.pos[1] + Math.sin(t * spec.speed + idx * 1.8) * 0.12 + py * 0.18,
        0.08
      );
      orb.scale.setScalar(fade);
    });
  });

  return (
    <group>
      <ambientLight ref={baseLightRef} intensity={1.12} color="#f8f2e8" />
      <directionalLight ref={frontLightRef} position={[0.4, 0.8, 3.5]} intensity={1.05} color="#fff7eb" />

      <pointLight
        ref={cursorLightRef}
        position={[0.8, 0.25, 2.4]}
        intensity={2.25}
        color="#f5a638"
        distance={7.5}
        decay={1.6}
      />

      <group ref={groupRef} position={[0.62, -0.34, 0]} scale={[0.88, 0.88, 0.88]}>
        <mesh castShadow receiveShadow>
          <planeGeometry args={[3.35, 3.35, 224, 224]} />
          <meshStandardMaterial
            ref={matRef}
            map={albedoTex}
            displacementMap={depthTex}
            displacementScale={0.14}
            displacementBias={-0.05}
            normalMap={normalTex}
            normalScale={new THREE.Vector2(0.8, 0.8)}
            roughness={0.58}
            metalness={0.05}
            transparent
            alphaTest={0.06}
          />
        </mesh>

        <mesh ref={haloRef} position={[0, 0.15, -0.35]}>
          <torusGeometry args={[1.44, 0.009, 12, 96]} />
          <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.95} transparent opacity={0.58} />
        </mesh>

        <mesh ref={meridianRef} position={[0, 0.15, -0.45]}>
          <torusGeometry args={[1.66, 0.005, 10, 96]} />
          <meshStandardMaterial color={GOLD_LIGHT} emissive={GOLD} emissiveIntensity={0.65} transparent opacity={0.35} />
        </mesh>

        <group ref={ticksRef} position={[0, 0.15, -0.4]}>
          {tickAngles.map((a, idx) => (
            <mesh key={idx} position={[Math.cos(a) * 1.54, Math.sin(a) * 1.54, 0]} rotation={[0, 0, a]}>
              <boxGeometry args={[idx % 3 === 0 ? 0.09 : 0.045, 0.008, 0.008]} />
              <meshStandardMaterial
                color={idx % 3 === 0 ? GOLD_LIGHT : GOLD}
                emissive={GOLD}
                emissiveIntensity={0.85}
                transparent
                opacity={idx % 3 === 0 ? 0.72 : 0.42}
              />
            </mesh>
          ))}
        </group>

        {glassOrbs.map((spec, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              glassOrbsRef.current[idx] = el;
            }}
            position={spec.pos}
          >
            <sphereGeometry args={[spec.r, 36, 36]} />
            <shaderMaterial
              transparent
              depthWrite={false}
              vertexShader={`
                varying vec3 vNormal;
                varying vec3 vViewPos;
                void main() {
                  vec4 mv = modelViewMatrix * vec4(position, 1.0);
                  vViewPos = -mv.xyz;
                  vNormal = normalize(normalMatrix * normal);
                  gl_Position = projectionMatrix * mv;
                }
              `}
              fragmentShader={`
                varying vec3 vNormal;
                varying vec3 vViewPos;
                void main() {
                  vec3 N = normalize(vNormal);
                  vec3 V = normalize(vViewPos);
                  vec3 L = normalize(vec3(1.2, 1.6, 2.5));
                  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
                  float spec = pow(max(dot(reflect(-L, N), V), 0.0), 72.0);
                  vec3 rimCol = vec3(0.92, 0.80, 0.58);
                  vec3 specCol = vec3(1.0, 0.97, 0.9);
                  vec3 col = rimCol * fresnel + specCol * spec * 1.4;
                  float alpha = clamp(0.04 + fresnel * 0.78 + spec * 0.95, 0.0, 0.92);
                  gl_FragColor = vec4(col, alpha);
                }
              `}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
};

// === ACT II: CYBER LAND (KEPT SAFE + EVELYN HSIAO my-3d-resume CLICK-TO-FLY PINS) ===
function useTerminalScreenTexture() {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 320;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, texture: t };
  }, []);

  useFrame(({ clock }) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const t = clock.getElapsedTime();

    ctx.fillStyle = '#0e0b09';
    ctx.fillRect(0, 0, 512, 320);

    ctx.fillStyle = '#1b1511';
    ctx.fillRect(8, 8, 496, 22);
    ctx.fillStyle = GOLD_LIGHT;
    ctx.font = 'bold 11px monospace';
    ctx.fillText('HYPRLAND // KALI-OS', 16, 23);
    ctx.fillStyle = '#a89f94';
    ctx.fillText('WS:[1][2][3]', 220, 23);
    ctx.fillStyle = '#4ade80';
    ctx.fillText('ETH0: UP', 430, 23);

    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 36, 290, 276);
    ctx.fillStyle = '#14100d';
    ctx.fillRect(9, 37, 288, 274);

    const lines = [
      '┌──(ebenezer㉿kali)-[~]',
      '└─$ nmap -sV -Pn 10.10.14.0/24',
      '22/tcp   open  ssh     OpenSSH 9.6',
      '80/tcp   open  http    nginx 1.24',
      '443/tcp  open  https   TLSv1.3',
      '514/udp  open  syslog  Wazuh-SIEM',
      '└─$ tshark -i eth0 -Y "dns"',
      `pkt#${Math.floor(t * 14) % 999} 192.168.1.42 -> DNS A`,
      `pkt#${Math.floor(t * 14 + 3) % 999} TLS ClientHello OK`,
      '0 anomalies · baseline nominal',
    ];
    ctx.font = '11px monospace';
    lines.forEach((line, idx) => {
      ctx.fillStyle = idx < 2 ? GOLD_LIGHT : idx === 9 ? '#4ade80' : '#e7dfd4';
      ctx.fillText(line, 18, 60 + idx * 24);
    });

    ctx.strokeStyle = '#332922';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(306, 36, 198, 276);
    ctx.fillStyle = '#14100d';
    ctx.fillRect(307, 37, 196, 274);

    ctx.fillStyle = '#f4efe8';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('PACKET STREAM', 318, 58);

    for (let i = 0; i < 10; i++) {
      const h = 14 + Math.abs(Math.sin(t * 2.5 + i * 0.7)) * 75;
      ctx.fillStyle = i % 3 === 0 ? GOLD : CYBER_ACCENT;
      ctx.fillRect(320 + i * 17, 165 - h, 10, h);
    }

    ctx.fillStyle = '#a89f94';
    ctx.font = '11px monospace';
    ctx.fillText('SOC MODE: ACTIVE', 318, 205);
    ctx.fillText('DUAL-BOOT: READY', 318, 228);
    ctx.fillStyle = '#4ade80';
    ctx.fillText('● FIREWALL ON', 318, 255);

    texture.needsUpdate = true;
  });

  return texture;
}

function useSocRadarTexture() {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 300;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, texture: t };
  }, []);

  useFrame(({ clock }) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const t = clock.getElapsedTime();

    ctx.fillStyle = '#0e0b09';
    ctx.fillRect(0, 0, 400, 300);

    const cx = 135;
    const cy = 155;
    ctx.strokeStyle = 'rgba(222, 200, 159, 0.22)';
    ctx.lineWidth = 1.5;
    [32, 64, 96].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    const angle = t * 1.6;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * 96, cy + Math.sin(angle) * 96);
    ctx.stroke();

    const blips = [
      [cx + 42, cy - 30],
      [cx - 50, cy + 25],
      [cx + 18, cy + 56],
    ];
    blips.forEach(([bx, by], i) => {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + i * 2);
      ctx.fillStyle = i === 0 ? GOLD_LIGHT : '#4ade80';
      ctx.globalAlpha = 0.4 + pulse * 0.6;
      ctx.beginPath();
      ctx.arc(bx, by, 4 + pulse * 2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = GOLD_LIGHT;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('SIEM // WAZUH', 255, 55);
    ctx.fillStyle = '#e7dfd4';
    ctx.font = '11px monospace';
    ctx.fillText('EVENTS: 14,820', 255, 88);
    ctx.fillText('ALERTS: 0 CRIT', 255, 114);
    ctx.fillText('RULES:  SIGMA', 255, 140);
    ctx.fillText('PCAP:   CLEAN', 255, 166);
    ctx.fillStyle = '#4ade80';
    ctx.fillText('STATUS: GUARD', 255, 205);

    texture.needsUpdate = true;
  });

  return texture;
}

const CyberLandChapter3D: React.FC<{
  theme: 'light' | 'dark';
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  cyberFocusKey: CyberFocusKey;
  onSelectCyberFocus: (key: CyberFocusKey, label?: string) => void;
}> = ({ theme, scrollRef, pointerRef, cyberFocusKey, onSelectCyberFocus }) => {
  const rootRef = useRef<THREE.Group>(null);
  const groupRef = useRef<THREE.Group>(null);
  const orbitRingRef = useRef<THREE.Mesh>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const radarDishRef = useRef<THREE.Group>(null);
  const sentinelBotRef = useRef<THREE.Group>(null);
  const sentinelHeadRef = useRef<THREE.Group>(null);
  const packetOrbsRef = useRef<Array<THREE.Mesh | null>>([]);
  const [showPins, setShowPins] = React.useState(false);

  const leftScreenTex = useTerminalScreenTexture();
  const rightScreenTex = useSocRadarTexture();
  const isDark = theme === 'dark';

  const { arcGeos, curves } = useMemo(() => {
    const c1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.78, 1.15, -0.55),
      new THREE.Vector3(-1.05, 1.85, -0.4),
      new THREE.Vector3(-0.28, 1.4, -0.25),
    ]);
    const c2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.76, 1.35, -0.12),
      new THREE.Vector3(1.3, 1.75, -0.38),
      new THREE.Vector3(1.82, 0.95, -0.65),
    ]);
    return {
      curves: [c1, c2],
      arcGeos: [new THREE.TubeGeometry(c1, 28, 0.011, 8, false), new THREE.TubeGeometry(c2, 28, 0.011, 8, false)],
    };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = scrollRef.current;
    const w = chapterWeight(p, 0.5, 0.94, 1.56, 1.8);

    const activePins = w > 0.72;
    if (activePins !== showPins) setShowPins(activePins);

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      rootRef.current.position.set(0, THREE.MathUtils.lerp(-1.2, 0, w), 0);
      const sc = THREE.MathUtils.lerp(0.68, 1.0, w);
      rootRef.current.scale.set(sc, sc, sc);
    }

    if (groupRef.current) {
      groupRef.current.rotation.y = cyberFocusKey
        ? THREE.MathUtils.lerp(groupRef.current.rotation.y, 0, 0.08)
        : Math.sin(t * 0.22) * 0.08 + pointerRef.current.x * 0.06;
    }
    if (orbitRingRef.current) orbitRingRef.current.rotation.z = t * 0.32;
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = -t * 0.18;
      outerRingRef.current.rotation.x = Math.PI / 2.2 + Math.sin(t * 0.4) * 0.08;
    }
    if (radarDishRef.current) radarDishRef.current.rotation.y = t * 0.85;

    if (sentinelBotRef.current) {
      sentinelBotRef.current.position.y = 1.18 + Math.sin(t * 2.1) * 0.12;
      sentinelBotRef.current.rotation.y = THREE.MathUtils.lerp(
        sentinelBotRef.current.rotation.y,
        -0.25 + pointerRef.current.x * 0.55,
        0.1
      );
      sentinelBotRef.current.rotation.x = THREE.MathUtils.lerp(
        sentinelBotRef.current.rotation.x,
        -pointerRef.current.y * 0.32,
        0.1
      );
    }
    if (sentinelHeadRef.current) {
      sentinelHeadRef.current.rotation.z = Math.sin(t * 1.4) * 0.08;
      sentinelHeadRef.current.rotation.y = pointerRef.current.x * 0.25;
    }

    packetOrbsRef.current.forEach((orb, idx) => {
      if (!orb) return;
      const curve = curves[idx % curves.length];
      const u = (t * 0.48 + idx * 0.35) % 1;
      orb.position.copy(curve.getPointAt(u));
    });
  });

  const pick = (key: Exclude<CyberFocusKey, null>, label: string) => {
    soundEngine.playClick();
    onSelectCyberFocus(cyberFocusKey === key ? null : key, label);
  };

  return (
    <group ref={rootRef}>
      <ambientLight intensity={isDark ? 1.15 : 1.35} />
      <directionalLight position={[6, 10, 6]} intensity={isDark ? 1.75 : 1.7} color="#fff7eb" />
      <pointLight position={[-3.5, 4.2, 3.2]} intensity={2.8} color={GOLD_LIGHT} distance={16} />
      <pointLight position={[3.2, 2.4, -2.2]} intensity={1.8} color={CYBER_ACCENT} distance={12} />

      <Float speed={1.1} rotationIntensity={0.03} floatIntensity={0.2}>
        <group ref={groupRef} position={[0, -0.35, 0]}>
          {/* Floating Cyber Island Base */}
          <mesh position={[0, 0, 0]} receiveShadow castShadow>
            <cylinderGeometry args={[2.95, 2.7, 0.32, 8]} />
            <meshStandardMaterial color={isDark ? '#1c1612' : '#ded8cc'} roughness={0.58} metalness={0.22} />
          </mesh>
          <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[2.86, 0.03, 12, 8]} />
            <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.15} />
          </mesh>
          <mesh position={[0, -0.58, 0]}>
            <coneGeometry args={[2.35, 0.9, 8]} />
            <meshStandardMaterial color={isDark ? '#15100d' : '#c8c0b2'} roughness={0.85} />
          </mesh>

          {/* Desk & Dual Monitors */}
          <group position={[0.15, 0.16, -0.05]}>
            <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.45, 0.09, 1.15]} />
              <meshStandardMaterial color="#241b16" roughness={0.38} metalness={0.35} />
            </mesh>
            <mesh position={[0, 0.72, 0.58]}>
              <boxGeometry args={[2.4, 0.025, 0.02]} />
              <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.2} />
            </mesh>
            {[
              [-1.08, 0.36, -0.45],
              [1.08, 0.36, -0.45],
              [-1.08, 0.36, 0.45],
              [1.08, 0.36, 0.45],
            ].map(([x, y, z], idx) => (
              <mesh key={idx} position={[x, y, z]} castShadow>
                <boxGeometry args={[0.08, 0.72, 0.08]} />
                <meshStandardMaterial color="#171310" metalness={0.6} roughness={0.3} />
              </mesh>
            ))}

            {/* Left Monitor (Kali Hyprland) */}
            <group position={[-0.28, 1.24, -0.25]} onClick={() => pick('desk', 'Kali Linux (Hyprland) + Dual-Boot Workstation')}>
              <mesh position={[0, -0.32, -0.05]}>
                <cylinderGeometry args={[0.05, 0.07, 0.38, 12]} />
                <meshStandardMaterial color="#3c322b" metalness={0.7} roughness={0.2} />
              </mesh>
              <mesh position={[0, -0.48, 0]}>
                <boxGeometry args={[0.42, 0.03, 0.24]} />
                <meshStandardMaterial color="#241b16" metalness={0.7} roughness={0.2} />
              </mesh>
              <mesh castShadow>
                <boxGeometry args={[1.42, 0.84, 0.06]} />
                <meshStandardMaterial color="#171310" roughness={0.3} metalness={0.6} />
              </mesh>
              <mesh position={[0, 0, 0.035]}>
                <planeGeometry args={[1.34, 0.76]} />
                <meshBasicMaterial map={leftScreenTex} />
              </mesh>
            </group>

            {/* Right Monitor (SOC SIEM Radar) */}
            <group
              position={[0.76, 1.18, -0.12]}
              rotation={[0, -0.38, 0]}
              onClick={() => pick('radar', 'SOC SIEM Detection & Wazuh Alert Radar')}
            >
              <mesh position={[0, -0.3, -0.04]}>
                <cylinderGeometry args={[0.04, 0.055, 0.34, 12]} />
                <meshStandardMaterial color="#3c322b" metalness={0.7} roughness={0.2} />
              </mesh>
              <mesh castShadow>
                <boxGeometry args={[0.84, 0.68, 0.05]} />
                <meshStandardMaterial color="#171310" roughness={0.3} metalness={0.6} />
              </mesh>
              <mesh position={[0, 0, 0.03]}>
                <planeGeometry args={[0.77, 0.61]} />
                <meshBasicMaterial map={rightScreenTex} />
              </mesh>
            </group>

            <mesh position={[-0.18, 0.78, 0.24]} rotation={[0.04, 0, 0]} castShadow>
              <boxGeometry args={[0.72, 0.035, 0.24]} />
              <meshStandardMaterial color="#171310" roughness={0.4} />
            </mesh>
            <mesh position={[-0.18, 0.8, 0.24]} rotation={[0.04, 0, 0]}>
              <boxGeometry args={[0.66, 0.015, 0.19]} />
              <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.6} />
            </mesh>
            <mesh position={[0.38, 0.785, 0.25]} castShadow>
              <boxGeometry args={[0.11, 0.04, 0.17]} />
              <meshStandardMaterial color="#241b16" roughness={0.3} />
            </mesh>

            <group position={[-0.9, 0.86, 0.2]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.075, 0.068, 0.17, 16]} />
                <meshStandardMaterial color="#f7f4ed" roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.075, 0]}>
                <cylinderGeometry args={[0.062, 0.062, 0.02, 16]} />
                <meshStandardMaterial color="#451a03" roughness={0.2} />
              </mesh>
            </group>

            <group position={[-0.15, 0, 0.98]}>
              <mesh position={[0, 0.34, 0]}>
                <cylinderGeometry args={[0.04, 0.04, 0.34, 10]} />
                <meshStandardMaterial color="#3c322b" metalness={0.7} />
              </mesh>
              <mesh position={[0, 0.06, 0]}>
                <cylinderGeometry args={[0.32, 0.32, 0.05, 5]} />
                <meshStandardMaterial color="#241b16" metalness={0.6} />
              </mesh>
              <mesh position={[0, 0.52, 0]} castShadow>
                <boxGeometry args={[0.56, 0.09, 0.52]} />
                <meshStandardMaterial color="#171310" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.92, 0.22]} rotation={[-0.1, 0, 0]} castShadow>
                <boxGeometry args={[0.52, 0.75, 0.09]} />
                <meshStandardMaterial color="#171310" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.96, 0.17]} rotation={[-0.1, 0, 0]}>
                <boxGeometry args={[0.14, 0.52, 0.02]} />
                <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.8} />
              </mesh>
            </group>
          </group>

          {/* Lab Server Rack */}
          <group
            position={[-1.78, 0.72, -0.55]}
            rotation={[0, 0.35, 0]}
            onClick={() => pick('server', 'Lab Server Rack: Wazuh / Suricata / PCAP Capture')}
          >
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.62, 1.12, 0.56]} />
              <meshStandardMaterial color="#171310" roughness={0.4} metalness={0.55} />
            </mesh>
            {[0.34, 0.12, -0.1, -0.32].map((y, i) => (
              <group key={i} position={[0, y, 0.285]}>
                <mesh>
                  <boxGeometry args={[0.5, 0.12, 0.02]} />
                  <meshStandardMaterial color="#241b16" />
                </mesh>
                <mesh position={[-0.18, 0, 0.015]}>
                  <sphereGeometry args={[0.022, 8, 8]} />
                  <meshStandardMaterial
                    color={i % 2 === 0 ? '#4ade80' : GOLD}
                    emissive={i % 2 === 0 ? '#4ade80' : GOLD}
                    emissiveIntensity={1.6}
                  />
                </mesh>
              </group>
            ))}
          </group>

          {/* Spinning Radar Dish */}
          <group
            ref={radarDishRef}
            position={[1.82, 0.45, -0.65]}
            onClick={() => pick('dish', 'Packet & Wireless Recon Telemetry Dish')}
          >
            <mesh position={[0, 0, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.14, 0.58, 12]} />
              <meshStandardMaterial color="#3c322b" metalness={0.6} />
            </mesh>
            <mesh position={[0, 0.42, 0.08]} rotation={[0.55, 0, 0]} castShadow>
              <sphereGeometry args={[0.35, 16, 12, 0, Math.PI * 2, 0, 0.9]} />
              <meshStandardMaterial color="#241b16" side={THREE.DoubleSide} metalness={0.5} />
            </mesh>
            <mesh position={[0, 0.52, 0.2]}>
              <sphereGeometry args={[0.055, 12, 12]} />
              <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.8} />
            </mesh>
          </group>

          {/* R4X / Rememberall Cursor-Tracking Sentinel Bot */}
          <group
            ref={sentinelBotRef}
            position={[2.05, 1.18, 0.95]}
            onClick={() => pick('bot', 'R4X / Rememberall Sentinel — Cursor-Tracking SOC Companion')}
          >
            <mesh castShadow>
              <sphereGeometry args={[0.34, 32, 32]} />
              <meshPhysicalMaterial color="#0d0b10" metalness={0.25} roughness={0.06} clearcoat={1} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.342, 0.012, 10, 48]} />
              <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.1} />
            </mesh>
            <mesh position={[-0.085, 0.02, 0.315]}>
              <capsuleGeometry args={[0.032, 0.085, 8, 12]} />
              <meshStandardMaterial color="#ffffff" emissive="#e0f2fe" emissiveIntensity={2.4} />
            </mesh>
            <mesh position={[0.085, 0.02, 0.315]}>
              <capsuleGeometry args={[0.032, 0.085, 8, 12]} />
              <meshStandardMaterial color="#ffffff" emissive="#e0f2fe" emissiveIntensity={2.4} />
            </mesh>
            <group ref={sentinelHeadRef} position={[0, 0.44, 0]}>
              <mesh>
                <sphereGeometry args={[0.16, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
                <meshPhysicalMaterial color="#191418" roughness={0.12} clearcoat={1} />
              </mesh>
              <mesh position={[0, 0.19, 0]}>
                <cylinderGeometry args={[0.008, 0.008, 0.14, 8]} />
                <meshStandardMaterial color={GOLD_LIGHT} emissive={GOLD} emissiveIntensity={1.4} />
              </mesh>
              <mesh position={[0, 0.27, 0]}>
                <sphereGeometry args={[0.024, 10, 10]} />
                <meshStandardMaterial color={CYBER_ACCENT} emissive={CYBER_ACCENT} emissiveIntensity={2.2} />
              </mesh>
            </group>
            <mesh position={[0, -0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.16, 0.42, 32]} />
              <meshBasicMaterial color="#8b5cf6" transparent opacity={0.28} side={THREE.DoubleSide} />
            </mesh>
          </group>

          {arcGeos.map((geo, idx) => (
            <mesh key={idx} geometry={geo}>
              <meshBasicMaterial color={idx === 0 ? GOLD_LIGHT : CYBER_ACCENT} transparent opacity={0.42} />
            </mesh>
          ))}
          {[0, 1, 2, 3].map((idx) => (
            <mesh
              key={idx}
              ref={(el) => {
                packetOrbsRef.current[idx] = el;
              }}
            >
              <sphereGeometry args={[0.042, 10, 10]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? GOLD_LIGHT : CYBER_ACCENT}
                emissive={idx % 2 === 0 ? GOLD : CYBER_ACCENT}
                emissiveIntensity={2.2}
              />
            </mesh>
          ))}

          <mesh ref={orbitRingRef} position={[0, 0.95, 0]} rotation={[Math.PI / 2.3, 0.2, 0]}>
            <torusGeometry args={[3.35, 0.02, 16, 80]} />
            <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.8} roughness={0.2} metalness={0.9} />
          </mesh>
          <mesh ref={outerRingRef} position={[0, 1.05, 0]} rotation={[Math.PI / 2.1, -0.25, 0]}>
            <torusGeometry args={[3.75, 0.013, 16, 90]} />
            <meshStandardMaterial color={GOLD_LIGHT} roughness={0.25} metalness={0.85} />
          </mesh>

          {/* Evelyn Hsiao my-3d-resume World-Space Click-to-Fly Object Pins */}
          {showPins && (
            <>
              <Html position={[-0.15, 2.0, -0.25]} center distanceFactor={11}>
                <button
                  type="button"
                  className={`scene-pin-pill ${cyberFocusKey === 'desk' ? 'is-focused' : ''}`}
                  onClick={() => pick('desk', 'Kali Linux (Hyprland) + Dual-Boot Workstation')}
                >
                  💻 Kali Desk
                </button>
              </Html>
              <Html position={[0.92, 1.88, -0.1]} center distanceFactor={11}>
                <button
                  type="button"
                  className={`scene-pin-pill ${cyberFocusKey === 'radar' ? 'is-focused' : ''}`}
                  onClick={() => pick('radar', 'SOC SIEM Detection & Wazuh Radar')}
                >
                  🖥️ SIEM Radar
                </button>
              </Html>
              <Html position={[-1.78, 1.65, -0.55]} center distanceFactor={11}>
                <button
                  type="button"
                  className={`scene-pin-pill ${cyberFocusKey === 'server' ? 'is-focused' : ''}`}
                  onClick={() => pick('server', 'Lab Server Rack: Wazuh / Suricata')}
                >
                  🗄️ Lab Server
                </button>
              </Html>
              <Html position={[2.05, 2.02, 0.95]} center distanceFactor={11}>
                <button
                  type="button"
                  className={`scene-pin-pill ${cyberFocusKey === 'bot' ? 'is-focused' : ''}`}
                  onClick={() => pick('bot', 'R4X Sentinel Companion Bot')}
                >
                  🤖 R4X Bot
                </button>
              </Html>
            </>
          )}
        </group>
      </Float>

      <ContactShadows position={[0, -2.1, 0]} opacity={isDark ? 0.35 : 0.18} scale={11} blur={2.4} far={5} />
    </group>
  );
};

// === ACT III: CODEITALONE SPIRAL GALAXY & ORBITING SECURITY DOMAIN SOLAR SYSTEM ===
const DOMAIN_PLANETS = [
  { orbit: 1.55, size: 0.16, color: '#b98a3d', speed: 0.95, zTilt: 0.08, ring: false },
  { orbit: 2.15, size: 0.24, color: '#38bdf8', speed: 0.65, zTilt: -0.14, ring: true },
  { orbit: 2.78, size: 0.2, color: '#f97316', speed: 0.48, zTilt: 0.18, ring: false },
  { orbit: 3.35, size: 0.22, color: '#a78bfa', speed: 0.36, zTilt: -0.1, ring: true },
  { orbit: 3.95, size: 0.19, color: '#4ade80', speed: 0.28, zTilt: 0.12, ring: false },
];

const GalaxySolarChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  focusedDomainIdx: number;
  onSelectDomain: (idx: number) => void;
}> = ({ scrollRef, pointerRef, focusedDomainIdx, onSelectDomain }) => {
  const rootRef = useRef<THREE.Group>(null);
  const galaxyRef = useRef<THREE.Points>(null);
  const pivotsRef = useRef<Array<THREE.Group | null>>([]);
  const sunRef = useRef<THREE.Mesh>(null);
  const asteroidRef = useRef<THREE.Points>(null);

  const { galaxyGeo, asteroidGeo } = useMemo(() => {
    const count = 4200;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const arms = 4;
    const radius = 5.4;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const arm = i % arms;
      const dist = Math.pow(Math.random(), 0.72) * radius;
      const angle = dist * 2.5 + (arm / arms) * Math.PI * 2;
      const spread = (Math.random() - 0.5) * 0.45 * (0.4 + dist / radius);
      pos[i3] = Math.cos(angle + spread) * dist;
      pos[i3 + 1] = (Math.random() - 0.5) * 0.24 * (1 + dist * 0.25);
      pos[i3 + 2] = Math.sin(angle + spread) * dist;

      const t = dist / radius;
      const c = new THREE.Color();
      c.setHSL(0.11 + t * 0.46, 0.45, 0.88 - t * 0.36);
      col[i3] = c.r;
      col[i3 + 1] = c.g;
      col[i3 + 2] = c.b;
    }

    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    gGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    const astCount = 420;
    const aPos = new Float32Array(astCount * 3);
    for (let i = 0; i < astCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2.45 + Math.random() * 0.42;
      aPos[i * 3] = Math.cos(a) * r;
      aPos[i * 3 + 1] = (Math.random() - 0.5) * 0.16;
      aPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const aGeo = new THREE.BufferGeometry();
    aGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));

    return { galaxyGeo: gGeo, asteroidGeo: aGeo };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = scrollRef.current;
    const w = chapterWeight(p, 1.68, 1.98, 2.56, 2.82);

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.35, 1.0, w);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(1.85, 0.1, 0);
      rootRef.current.rotation.x = 0.42 + pointerRef.current.y * 0.14;
      rootRef.current.rotation.y = pointerRef.current.x * 0.22;
    }

    if (galaxyRef.current) galaxyRef.current.rotation.y = t * 0.05;
    if (asteroidRef.current) asteroidRef.current.rotation.y = -t * 0.08;
    if (sunRef.current) sunRef.current.scale.setScalar(1 + Math.sin(t * 1.8) * 0.06);

    pivotsRef.current.forEach((pivot, idx) => {
      if (!pivot) return;
      const spec = DOMAIN_PLANETS[idx];
      pivot.rotation.y = t * spec.speed * 0.45 + idx * 1.3;
    });
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={0.85} />
      <pointLight position={[0, 0, 0]} intensity={4.8} color="#ffcf5c" distance={14} />
      <pointLight position={[3, 4, 4]} intensity={2.2} color={CYBER_ACCENT} />

      {/* 4-Arm Spiral Galaxy Background */}
      <points ref={galaxyRef} geometry={galaxyGeo} position={[0, -0.35, -0.5]}>
        <pointsMaterial
          size={0.045}
          vertexColors
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Pulsing Central Sun */}
      <mesh ref={sunRef}>
        <sphereGeometry args={[0.52, 32, 32]} />
        <meshStandardMaterial color="#ffcc4d" emissive="#f59e0b" emissiveIntensity={1.65} />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.72, 24, 24]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.18} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>

      {/* Asteroid Belt */}
      <points ref={asteroidRef} geometry={asteroidGeo}>
        <pointsMaterial size={0.032} color={GOLD_LIGHT} transparent opacity={0.7} />
      </points>

      {/* 5 Orbiting Security Domain Planets */}
      {DOMAIN_PLANETS.map((pl, idx) => {
        const active = focusedDomainIdx === idx;
        return (
          <group key={idx}>
            <mesh rotation={[Math.PI / 2 + pl.zTilt, 0, 0]}>
              <torusGeometry args={[pl.orbit, active ? 0.015 : 0.006, 8, 96]} />
              <meshBasicMaterial color={active ? pl.color : GOLD_LIGHT} transparent opacity={active ? 0.85 : 0.24} />
            </mesh>
            <group
              ref={(el) => {
                pivotsRef.current[idx] = el;
              }}
              rotation={[pl.zTilt, 0, 0]}
            >
              <group
                position={[pl.orbit, 0, 0]}
                onClick={(e) => {
                  e.stopPropagation();
                  soundEngine.playClick();
                  onSelectDomain(idx);
                }}
              >
                <mesh scale={active ? 1.32 : 1}>
                  <sphereGeometry args={[pl.size, 24, 24]} />
                  <meshStandardMaterial
                    color={pl.color}
                    emissive={pl.color}
                    emissiveIntensity={active ? 0.85 : 0.25}
                    roughness={0.35}
                    metalness={0.4}
                  />
                </mesh>
                {pl.ring && (
                  <mesh rotation={[Math.PI / 2.6, 0.2, 0]}>
                    <ringGeometry args={[pl.size * 1.45, pl.size * 2.15, 40]} />
                    <meshBasicMaterial color={GOLD_LIGHT} transparent opacity={0.55} side={THREE.DoubleSide} />
                  </mesh>
                )}
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
};

// === ACT IV: THREE.JS GLSL PARTICLE SPHERE & ORBITS + CLICKABLE 3D PROJECT CARDS ===
const LabsParticleSphereChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  onOpenLab: (lab: LabProject) => void;
}> = ({ scrollRef, pointerRef, onOpenLab }) => {
  const rootRef = useRef<THREE.Group>(null);
  const sphereShaderRef = useRef<THREE.ShaderMaterial>(null);
  const orbitRingsRef = useRef<Array<THREE.Mesh | null>>([]);
  const cardsRef = useRef<Array<THREE.Group | null>>([]);
  const showCardsRef = useRef(false);
  const [showCards, setShowCards] = React.useState(false);

  const sphereGeo = useMemo(() => {
    const count = 1350;
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const phi = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = phi * i;
      const rad = 1.18;
      pos[i * 3] = Math.cos(theta) * r * rad;
      pos[i * 3 + 1] = y * rad;
      pos[i * 3 + 2] = Math.sin(theta) * r * rad;
      phase[i] = Math.random() * Math.PI * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    return g;
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
    }),
    []
  );

  const cardPositions: Array<[number, number, number]> = useMemo(
    () => [
      [-1.55, 0.9, 0.45],
      [1.55, 0.85, 0.35],
      [-1.5, -0.85, 0.55],
      [1.52, -0.88, 0.4],
    ],
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = scrollRef.current;
    const w = chapterWeight(p, 2.68, 2.98, 3.55, 3.82);

    const nextShow = w > 0.55;
    if (nextShow !== showCardsRef.current) {
      showCardsRef.current = nextShow;
      setShowCards(nextShow);
    }

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.35, 1.0, w);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(1.85, 0, 0);
      rootRef.current.rotation.y = pointerRef.current.x * 0.24;
      rootRef.current.rotation.x = pointerRef.current.y * 0.14;
    }

    if (sphereShaderRef.current) {
      sphereShaderRef.current.uniforms.uTime.value = t;
      sphereShaderRef.current.uniforms.uMouse.value.set(pointerRef.current.x, pointerRef.current.y);
    }

    orbitRingsRef.current.forEach((ring, idx) => {
      if (!ring) return;
      ring.rotation.z = t * (0.28 + idx * 0.1) * (idx % 2 === 0 ? 1 : -1);
      ring.rotation.x = 0.65 + idx * 0.65 + Math.sin(t * 0.4) * 0.12;
    });

    cardsRef.current.forEach((card, idx) => {
      if (!card) return;
      card.position.y = cardPositions[idx][1] + Math.sin(t * 1.15 + idx * 1.5) * 0.1;
    });
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={1.0} />
      <pointLight position={[2, 3, 4]} intensity={3.2} color={GOLD_LIGHT} />
      <pointLight position={[-2, -2, 2]} intensity={2.0} color={CYBER_ACCENT} />

      {/* Three.js WebGL GLSL Particle Sphere & Equatorial Orbits */}
      <points geometry={sphereGeo}>
        <shaderMaterial
          ref={sphereShaderRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={uniforms}
          vertexShader={`
            uniform float uTime;
            uniform vec2 uMouse;
            attribute float aPhase;
            varying float vMix;
            void main() {
              vec3 pos = position;
              float ripple = sin(pos.x * 3.8 + uTime * 1.7 + aPhase * 0.35) * cos(pos.y * 3.8 - uTime * 1.4);
              pos += normalize(pos) * ripple * (0.14 + length(uMouse) * 0.08);
              float ang = uTime * 0.22;
              mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
              pos.xz = rot * pos.xz;
              vec4 mv = modelViewMatrix * vec4(pos, 1.0);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = clamp(24.0 / -mv.z, 2.0, 6.5);
              vMix = 0.5 + 0.5 * ripple;
            }
          `}
          fragmentShader={`
            varying float vMix;
            void main() {
              float d = length(gl_PointCoord - vec2(0.5));
              if (d > 0.5) discard;
              float alpha = smoothstep(0.5, 0.08, d);
              vec3 gold = vec3(0.87, 0.72, 0.45);
              vec3 cyan = vec3(0.22, 0.74, 0.97);
              gl_FragColor = vec4(mix(gold, cyan, vMix), alpha * 0.9);
            }
          `}
        />
      </points>

      {[1.52, 1.75, 1.98].map((r, idx) => (
        <mesh
          key={r}
          ref={(el) => {
            orbitRingsRef.current[idx] = el;
          }}
        >
          <torusGeometry args={[r, 0.011, 10, 96]} />
          <meshBasicMaterial color={idx === 1 ? CYBER_ACCENT : GOLD_LIGHT} transparent opacity={0.55} />
        </mesh>
      ))}

      {/* 4 Clickable 3D Floating Project Cards */}
      {LAB_PROJECTS.slice(0, 4).map((lab, idx) => (
        <group
          key={lab.id}
          position={cardPositions[idx]}
          ref={(el) => {
            cardsRef.current[idx] = el;
          }}
          onClick={(e) => {
            e.stopPropagation();
            soundEngine.playClick();
            onOpenLab(lab);
          }}
        >
          <mesh>
            <boxGeometry args={[1.05, 0.62, 0.05]} />
            <meshPhysicalMaterial
              color="#1b1512"
              roughness={0.18}
              metalness={0.4}
              clearcoat={1}
              transparent
              opacity={0.88}
            />
          </mesh>
          <mesh position={[0, 0.31, 0]}>
            <boxGeometry args={[1.05, 0.02, 0.06]} />
            <meshBasicMaterial color={idx % 2 === 0 ? GOLD : CYBER_ACCENT} />
          </mesh>
          {showCards && (
            <Html position={[0, 0, 0.05]} center distanceFactor={9}>
              <button
                type="button"
                className="card-3d-label"
                onClick={(e) => {
                  e.stopPropagation();
                  soundEngine.playClick();
                  onOpenLab(lab);
                }}
              >
                <span>{lab.category}</span>
                <strong>{lab.title}</strong>
              </button>
            </Html>
          )}
        </group>
      ))}
    </group>
  );
};

// === ACT VI: CODEITALONE WAVE PARTICLE MATRIX + POLY PIZZA ANIMATED ROBOT MASCOT ===
const ContactObservatoryChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ scrollRef, pointerRef }) => {
  const rootRef = useRef<THREE.Group>(null);
  const gridMatRef = useRef<THREE.ShaderMaterial>(null);
  const [robotAnim, setRobotAnim] = React.useState<'Idle' | 'Jump' | 'Walk'>('Idle');

  const gridGeo = useMemo(() => {
    const cols = 18;
    const pos = new Float32Array(cols * cols * 3);
    let ptr = 0;
    for (let x = 0; x < cols; x++) {
      for (let z = 0; z < cols; z++) {
        pos[ptr++] = (x - (cols - 1) / 2) * 0.42;
        pos[ptr++] = -0.95;
        pos[ptr++] = (z - (cols - 1) / 2) * 0.42;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
    }),
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = scrollRef.current;
    const w = THREE.MathUtils.smoothstep(p, 4.65, 4.95);

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.5, 1.0, w);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(1.75, -0.25, 0);
      rootRef.current.rotation.y = -0.35 + pointerRef.current.x * 0.25;
    }

    if (gridMatRef.current) {
      gridMatRef.current.uniforms.uTime.value = t;
      gridMatRef.current.uniforms.uMouse.value.set(pointerRef.current.x, pointerRef.current.y);
    }
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={1.15} />
      <directionalLight position={[4, 6, 5]} intensity={1.8} color="#fff7eb" />
      <pointLight position={[-2, 3, 3]} intensity={3.0} color={GOLD_LIGHT} />
      <pointLight position={[2, 2, -2]} intensity={1.8} color={CYBER_ACCENT} />

      {/* Undulating 3D Cosine Particle Matrix Grid */}
      <points geometry={gridGeo}>
        <shaderMaterial
          ref={gridMatRef}
          transparent
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={`
            uniform float uTime;
            uniform vec2 uMouse;
            varying float vHeight;
            void main() {
              vec3 pos = position;
              float d = length(pos.xz - uMouse * 2.5);
              float wave = sin(pos.x * 1.4 + uTime * 2.0) * 0.18 + cos(pos.z * 1.4 - uTime * 1.6) * 0.18;
              float ripple = exp(-d * 0.55) * 0.52;
              pos.y += wave + ripple;
              vHeight = wave + ripple;
              vec4 mv = modelViewMatrix * vec4(pos, 1.0);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = clamp(22.0 / -mv.z, 2.5, 6.5);
            }
          `}
          fragmentShader={`
            varying float vHeight;
            void main() {
              float dist = length(gl_PointCoord - vec2(0.5));
              if (dist > 0.5) discard;
              vec3 gold = vec3(0.725, 0.541, 0.239);
              vec3 cyan = vec3(0.22, 0.74, 0.97);
              gl_FragColor = vec4(mix(gold, cyan, clamp(vHeight * 2.2, 0.0, 1.0)), 0.85);
            }
          `}
        />
      </points>

      {/* Poly Pizza CC0 Animated Rigged Robot Mascot */}
      <group position={[0, -0.78, 0]}>
        <Suspense
          fallback={
            <mesh position={[0, 0.9, 0]}>
              <capsuleGeometry args={[0.35, 0.9, 8, 16]} />
              <meshStandardMaterial color={GOLD} />
            </mesh>
          }
        >
          <AnimatedRobotMascot
            activeAnim={robotAnim}
            onInteract={() => {
              setRobotAnim((prev) => (prev === 'Idle' ? 'Jump' : prev === 'Jump' ? 'Walk' : 'Idle'));
            }}
          />
        </Suspense>
      </group>
    </group>
  );
};

// === CINEMATIC MULTI-WORLD CAMERA RIG ===
const CameraRig: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  cyberFocusKey: CyberFocusKey;
}> = ({ scrollRef, pointerRef, cyberFocusKey }) => {
  const { camera } = useThree();
  const lookTarget = useMemo(() => new THREE.Vector3(0, 0, 0), []);

  useFrame(() => {
    const p = scrollRef.current;
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    const toLand = THREE.MathUtils.smoothstep(p, 0.28, 0.92);
    const toSpace = THREE.MathUtils.smoothstep(p, 1.56, 1.98);
    const toDrive = THREE.MathUtils.smoothstep(p, 3.65, 3.98);
    const toContact = THREE.MathUtils.smoothstep(p, 4.65, 4.98);

    // Cyber Land default vs my-3d-resume flyTo target
    let landX: number;
    let landY: number;
    let landZ: number;
    let landLookX = -1.75;
    let landLookY = 0.25;
    let landLookZ = 0;

    if (cyberFocusKey && p > 0.6 && p < 1.65) {
      const target = CYBER_CAMERA_TARGETS[cyberFocusKey];
      landX = target.pos[0];
      landY = target.pos[1];
      landZ = target.pos[2];
      landLookX = target.look[0];
      landLookY = target.look[1];
      landLookZ = target.look[2];
    } else {
      const landLocal = THREE.MathUtils.clamp((p - 0.72) / 0.8, 0, 1);
      const angle = landLocal * Math.PI * 0.75 - 0.34 + px * 0.2;
      const landRadius = 9.8;
      landX = Math.sin(angle) * landRadius;
      landZ = Math.cos(angle) * landRadius;
      landY = 3.85 + py * 0.32;
    }

    const portPos = [0, 0.08, 4.35];
    const spacePos = [px * 0.35, 0.32 + py * 0.25, 6.8];
    const drivePos = [-0.6 + px * 0.4, 5.2 + py * 0.3, 7.8];
    const contactPos = [px * 0.32, 0.65 + py * 0.22, 6.1];

    let targetX = THREE.MathUtils.lerp(portPos[0], landX, toLand);
    let targetY = THREE.MathUtils.lerp(portPos[1], landY, toLand);
    let targetZ = THREE.MathUtils.lerp(portPos[2], landZ, toLand);

    targetX = THREE.MathUtils.lerp(targetX, spacePos[0], toSpace);
    targetY = THREE.MathUtils.lerp(targetY, spacePos[1], toSpace);
    targetZ = THREE.MathUtils.lerp(targetZ, spacePos[2], toSpace);

    targetX = THREE.MathUtils.lerp(targetX, drivePos[0], toDrive);
    targetY = THREE.MathUtils.lerp(targetY, drivePos[1], toDrive);
    targetZ = THREE.MathUtils.lerp(targetZ, drivePos[2], toDrive);

    targetX = THREE.MathUtils.lerp(targetX, contactPos[0], toContact);
    targetY = THREE.MathUtils.lerp(targetY, contactPos[1], toContact);
    targetZ = THREE.MathUtils.lerp(targetZ, contactPos[2], toContact);

    camera.position.x += (targetX - camera.position.x) * 0.075;
    camera.position.y += (targetY - camera.position.y) * 0.075;
    camera.position.z += (targetZ - camera.position.z) * 0.075;

    let lx = THREE.MathUtils.lerp(0, landLookX, toLand);
    let ly = THREE.MathUtils.lerp(0, landLookY, toLand);
    let lz = THREE.MathUtils.lerp(0, landLookZ, toLand);

    lx = THREE.MathUtils.lerp(lx, -0.15, toSpace);
    ly = THREE.MathUtils.lerp(ly, 0, toSpace);
    lz = THREE.MathUtils.lerp(lz, 0, toSpace);

    lx = THREE.MathUtils.lerp(lx, 0.85, toDrive);
    ly = THREE.MathUtils.lerp(ly, -0.35, toDrive);

    lx = THREE.MathUtils.lerp(lx, -0.1, toContact);
    ly = THREE.MathUtils.lerp(ly, 0.1, toContact);

    lookTarget.set(lx, ly, lz);
    camera.lookAt(lookTarget);
  });

  return null;
};

const CHAPTER_IDS = ['home', 'cyber-land', 'galaxy', 'labs', 'drive', 'contact'];

export const Unified3DStage: React.FC<Unified3DStageProps> = ({
  theme,
  cyberFocusKey,
  onSelectCyberFocus,
  focusedDomainIdx,
  onSelectDomain,
  onOpenLab,
  driveControlsRef,
  autopilotTarget,
  activeDriveZone,
  onDriveZoneEnter,
  onAutopilotArrive,
}) => {
  const scrollProgressRef = useRef(0);
  const pointerRef = useGlobalPointer();

  useEffect(() => {
    const computeChapterFloat = () => {
      const y = window.scrollY;
      const tops = CHAPTER_IDS.map((id) => {
        const el = document.getElementById(id);
        return el ? el.offsetTop : 0;
      });
      if (y <= tops[0]) {
        scrollProgressRef.current = 0;
        return;
      }
      const lastIdx = tops.length - 1;
      if (y >= tops[lastIdx]) {
        scrollProgressRef.current = lastIdx;
        return;
      }
      for (let i = 0; i < lastIdx; i++) {
        if (y >= tops[i] && y <= tops[i + 1]) {
          const span = Math.max(1, tops[i + 1] - tops[i]);
          scrollProgressRef.current = i + (y - tops[i]) / span;
          return;
        }
      }
    };

    computeChapterFloat();
    window.addEventListener('scroll', computeChapterFloat, { passive: true });
    window.addEventListener('resize', computeChapterFloat, { passive: true });
    return () => {
      window.removeEventListener('scroll', computeChapterFloat);
      window.removeEventListener('resize', computeChapterFloat);
    };
  }, []);

  // Ensure focus areas list has 5 entries matched with solar planets
  void PROFILE.focusAreas;

  return (
    <div className="canvas-backdrop" aria-hidden="true">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [0, 0.08, 4.35], fov: 42 }}
        gl={{ antialias: true, alpha: true }}
      >
        <CameraRig scrollRef={scrollProgressRef} pointerRef={pointerRef} cyberFocusKey={cyberFocusKey} />
        <RibbonParticleField scrollRef={scrollProgressRef} pointerRef={pointerRef} />
        <PortraitChapter3D scrollRef={scrollProgressRef} pointerRef={pointerRef} />
        <CyberLandChapter3D
          theme={theme}
          scrollRef={scrollProgressRef}
          pointerRef={pointerRef}
          cyberFocusKey={cyberFocusKey}
          onSelectCyberFocus={onSelectCyberFocus}
        />
        <GalaxySolarChapter3D
          scrollRef={scrollProgressRef}
          pointerRef={pointerRef}
          focusedDomainIdx={focusedDomainIdx}
          onSelectDomain={onSelectDomain}
        />
        <LabsParticleSphereChapter3D
          scrollRef={scrollProgressRef}
          pointerRef={pointerRef}
          onOpenLab={onOpenLab}
        />
        <BrunoRoverWorldChapter3D
          scrollRef={scrollProgressRef}
          pointerRef={pointerRef}
          controlsRef={driveControlsRef}
          autopilotTarget={autopilotTarget}
          activeZoneId={activeDriveZone}
          onZoneEnter={onDriveZoneEnter}
          onAutopilotArrive={onAutopilotArrive}
        />
        <ContactObservatoryChapter3D scrollRef={scrollProgressRef} pointerRef={pointerRef} />
        <Sparkles count={36} scale={[9, 5, 9]} size={1.5} speed={0.25} color={GOLD_LIGHT} opacity={0.32} />
      </Canvas>
    </div>
  );
};
