import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Float, Html, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { LAB_PROJECTS, LabProject, PROFILE } from '../data/portfolioData';
import { soundEngine } from '../utils/soundEngine';
import {
  AnimatedRobotMascot,
  DefenseVaultChapter3D,
  RobotGait,
} from './DriveWorldComponents';
import { PostProcessingEffects } from './PostProcessingEffects';

export type CyberFocusKey = 'desk' | 'radar' | 'server' | 'dish' | 'bot' | null;

interface Unified3DStageProps {
  cyberFocusKey: CyberFocusKey;
  onSelectCyberFocus: (key: CyberFocusKey, label?: string) => void;
  focusedDomainIdx: number;
  onSelectDomain: (idx: number) => void;
  selectedLabCategory: string;
  onOpenLab: (lab: LabProject) => void;
  activeVaultZone: string;
  onSelectVaultZone: (zoneId: string) => void;
  robotGait: RobotGait;
  onCycleRobotGait: () => void;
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

// === SURREAL COSMOS BACKDROP: EXPONENTIAL FOG, STARFIELD & LIQUID AURORA CANOPY ===
const SurrealAtmosphere: React.FC<{
  theme: 'light' | 'dark';
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ theme, scrollRef, pointerRef }) => {
  const { scene } = useThree();
  const fogRef = useRef<THREE.FogExp2 | null>(null);
  const bgColorRef = useRef(new THREE.Color(theme === 'dark' ? '#080605' : '#efe9dc'));
  const auroraMatRef = useRef<THREE.ShaderMaterial>(null);
  const starsRef = useRef<THREE.Points>(null);
  const isDark = theme === 'dark';

  const starGeo = useMemo(() => {
    const count = 1400;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 44;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 28;
      pos[i * 3 + 2] = -4 - Math.random() * 26;
      const c = new THREE.Color();
      c.setHSL(Math.random() > 0.35 ? 0.11 : 0.55, 0.55, 0.72 + Math.random() * 0.25);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }, []);

  const auroraUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uRealmMix: { value: 0 },
      uLightMode: { value: isDark ? 0 : 1 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    auroraUniforms.uLightMode.value = isDark ? 0 : 1;
    const initCol = new THREE.Color(isDark ? '#080605' : '#efe9dc');
    bgColorRef.current.copy(initCol);
    scene.background = bgColorRef.current;
    const f = new THREE.FogExp2(initCol.getHex(), isDark ? 0.032 : 0.022);
    scene.fog = f;
    fogRef.current = f;
    return () => {
      scene.fog = null;
      scene.background = null;
    };
  }, [scene, isDark, auroraUniforms]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = scrollRef.current;

    if (fogRef.current) {
      if (isDark) {
        const cSanctuary = new THREE.Color('#090706');
        const cCosmos = new THREE.Color('#050811');
        const cDrive = new THREE.Color('#120a07');
        const cHorizon = new THREE.Color('#07080f');
        const spaceMix = chapterWeight(p, 1.4, 2.1, 3.3, 4.1);
        const driveMix = chapterWeight(p, 3.5, 4.0, 4.5, 5.0);
        const horizonMix = THREE.MathUtils.smoothstep(p, 4.55, 5.0);

        const target = cSanctuary
          .clone()
          .lerp(cCosmos, spaceMix * 0.9)
          .lerp(cDrive, driveMix * 0.85)
          .lerp(cHorizon, horizonMix * 0.9);
        bgColorRef.current.lerp(target, 0.06);
        fogRef.current.color.copy(bgColorRef.current);
        fogRef.current.density = THREE.MathUtils.lerp(0.026, 0.038, Math.max(driveMix, horizonMix));
      } else {
        const lightPaper = new THREE.Color('#efe9dc');
        bgColorRef.current.lerp(lightPaper, 0.08);
        fogRef.current.color.copy(bgColorRef.current);
        fogRef.current.density = 0.02;
      }
    }

    if (auroraMatRef.current) {
      auroraMatRef.current.uniforms.uTime.value = t;
      auroraMatRef.current.uniforms.uRealmMix.value = p;
      auroraMatRef.current.uniforms.uMouse.value.x = THREE.MathUtils.lerp(
        auroraMatRef.current.uniforms.uMouse.value.x,
        pointerRef.current.x,
        0.06
      );
      auroraMatRef.current.uniforms.uMouse.value.y = THREE.MathUtils.lerp(
        auroraMatRef.current.uniforms.uMouse.value.y,
        pointerRef.current.y,
        0.06
      );
    }

    if (starsRef.current) {
      starsRef.current.rotation.y = pointerRef.current.x * 0.03 + t * 0.008;
      starsRef.current.rotation.x = -pointerRef.current.y * 0.02;
    }
  });

  return (
    <group>
      {/* Multi-Depth Ambient Cosmos Starfield */}
      <points ref={starsRef} geometry={starGeo}>
        <pointsMaterial
          size={0.075}
          vertexColors
          transparent
          opacity={isDark ? 0.65 : 0.35}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Flowing Liquid Silk Aurora Canopy Shader */}
      <mesh position={[0, 1.2, -16]}>
        <planeGeometry args={[46, 26, 1, 1]} />
        <shaderMaterial
          ref={auroraMatRef}
          transparent
          depthWrite={false}
          blending={isDark ? THREE.AdditiveBlending : THREE.NormalBlending}
          uniforms={auroraUniforms}
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec2 uMouse;
            uniform float uRealmMix;
            uniform float uLightMode;
            varying vec2 vUv;

            void main() {
              vec2 uv = vUv;
              float wave1 = sin(uv.x * 4.5 + uTime * 0.28 + uMouse.x * 0.6) * cos(uv.y * 3.2 - uTime * 0.22);
              float wave2 = sin(uv.x * 7.5 - uTime * 0.36 + uv.y * 2.5) * 0.5;
              float ribbon = smoothstep(0.18, 0.85, 0.5 + 0.5 * (wave1 * 0.65 + wave2 * 0.35));

              float horizon = exp(-pow((uv.y - 0.52 - uMouse.y * 0.06) * 2.6, 2.0));
              float sideFade = smoothstep(0.0, 0.28, uv.x) * smoothstep(1.0, 0.72, uv.x);

              vec3 goldAurora = vec3(0.76, 0.54, 0.22);
              vec3 cyberAurora = vec3(0.18, 0.62, 0.92);
              vec3 violetAurora = vec3(0.48, 0.32, 0.82);

              float cosmicShift = clamp(sin(uRealmMix * 1.15) * 0.5 + 0.5, 0.0, 1.0);
              vec3 col = mix(goldAurora, mix(cyberAurora, violetAurora, cosmicShift * 0.55), uv.x * 0.65 + wave2 * 0.35);

              float alpha = ribbon * horizon * sideFade * (uLightMode > 0.5 ? 0.1 : 0.22);
              gl_FragColor = vec4(col, alpha);
            }
          `}
        />
      </mesh>
    </group>
  );
};

// === ACT I: PORTRAIT (CLEAN SCULPTED 3D DEPTH PORTRAIT + WARM SANCTUARY AURA) ===
const PortraitChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ scrollRef, pointerRef }) => {
  const groupRef = useRef<THREE.Group>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const cursorLightRef = useRef<THREE.PointLight>(null);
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

  useFrame(() => {
    const p = scrollRef.current;
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    const fade = 1 - THREE.MathUtils.smoothstep(p, 0.14, 0.72);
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

    if (baseLightRef.current) baseLightRef.current.intensity = 1.15 * fade;
    if (frontLightRef.current) frontLightRef.current.intensity = 1.1 * fade;

    if (cursorLightRef.current) {
      cursorLightRef.current.intensity = 2.15 * fade;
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
  });

  return (
    <group>
      <ambientLight ref={baseLightRef} intensity={1.15} color="#f8f2e8" />
      <directionalLight ref={frontLightRef} position={[0.4, 0.8, 3.5]} intensity={1.1} color="#fff7eb" />

      <pointLight
        ref={cursorLightRef}
        position={[0.8, 0.25, 2.4]}
        intensity={2.15}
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

        {/* Soft Volumetric Sanctuary Aura behind Portrait */}
        <mesh position={[0, 0.12, -0.58]}>
          <planeGeometry args={[4.4, 4.4]} />
          <shaderMaterial
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            vertexShader={`
              varying vec2 vUv;
              void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `}
            fragmentShader={`
              varying vec2 vUv;
              void main() {
                float d = length(vUv - vec2(0.5)) * 2.0;
                float glow = exp(-d * d * 3.8) * 0.24;
                vec3 col = vec3(0.76, 0.56, 0.26);
                gl_FragColor = vec4(col, glow * smoothstep(1.0, 0.2, d));
              }
            `}
          />
        </mesh>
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
  const waterfallMatRef = useRef<THREE.ShaderMaterial>(null);
  const patrolDroneRef = useRef<THREE.Group>(null);
  const showPinsRef = useRef(false);
  const [showPins, setShowPins] = React.useState(false);

  const leftScreenTex = useTerminalScreenTexture();
  const rightScreenTex = useSocRadarTexture();
  const isDark = theme === 'dark';

  const { arcGeos, curves, waterfallGeo } = useMemo(() => {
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

    const wfCount = 72;
    const wfPos = new Float32Array(wfCount * 3);
    const wfSeed = new Float32Array(wfCount);
    for (let i = 0; i < wfCount; i++) {
      wfPos[i * 3] = 2.65 + (Math.random() - 0.5) * 0.45;
      wfPos[i * 3 + 1] = -0.15;
      wfPos[i * 3 + 2] = 0.8 + (Math.random() - 0.5) * 0.6;
      wfSeed[i] = Math.random();
    }
    const wGeo = new THREE.BufferGeometry();
    wGeo.setAttribute('position', new THREE.BufferAttribute(wfPos, 3));
    wGeo.setAttribute('aSeed', new THREE.BufferAttribute(wfSeed, 1));

    return {
      curves: [c1, c2],
      arcGeos: [new THREE.TubeGeometry(c1, 28, 0.011, 8, false), new THREE.TubeGeometry(c2, 28, 0.011, 8, false)],
      waterfallGeo: wGeo,
    };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = scrollRef.current;
    const w = chapterWeight(p, 0.35, 0.88, 1.48, 1.92);

    const activePins = w > 0.72;
    if (activePins !== showPinsRef.current) {
      showPinsRef.current = activePins;
      setShowPins(activePins);
    }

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

    if (waterfallMatRef.current) {
      waterfallMatRef.current.uniforms.uTime.value = t;
    }

    if (patrolDroneRef.current) {
      const ang = t * 0.55;
      patrolDroneRef.current.position.set(Math.cos(ang) * 3.1, 1.55 + Math.sin(t * 1.9) * 0.18, Math.sin(ang) * 3.1);
      patrolDroneRef.current.rotation.y = -ang;
    }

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

          <mesh ref={orbitRingRef} position={[0, -0.18, 0]} rotation={[Math.PI / 2.15, 0.14, 0]}>
            <torusGeometry args={[3.45, 0.018, 16, 80]} />
            <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.8} roughness={0.2} metalness={0.9} />
          </mesh>
          <mesh ref={outerRingRef} position={[0, -0.34, 0]} rotation={[Math.PI / 2.08, -0.18, 0]}>
            <torusGeometry args={[3.9, 0.011, 16, 90]} />
            <meshStandardMaterial color={GOLD_LIGHT} roughness={0.25} metalness={0.85} />
          </mesh>

          {/* Surreal Levitating Sub-Island Shards */}
          {[
            [-2.95, -0.68, 1.35, 0.24],
            [2.88, -0.82, -1.25, 0.28],
            [-2.25, -1.05, -1.85, 0.2],
            [2.4, -0.62, 1.65, 0.22],
          ].map(([sx, sy, sz, sr], idx) => (
            <group key={idx} position={[sx, sy, sz]}>
              <mesh rotation={[0.3 * idx, 0.6 * idx, 0.2]}>
                <octahedronGeometry args={[sr, 0]} />
                <meshStandardMaterial color={isDark ? '#1c1612' : '#cfc7b9'} roughness={0.5} metalness={0.35} />
              </mesh>
              <mesh position={[0, sr * 0.9, 0]}>
                <octahedronGeometry args={[sr * 0.28, 0]} />
                <meshStandardMaterial color={idx % 2 === 0 ? GOLD : CYBER_ACCENT} emissive={idx % 2 === 0 ? GOLD : CYBER_ACCENT} emissiveIntensity={1.6} />
              </mesh>
            </group>
          ))}

          {/* Cascading Cyber Telemetry Waterfall off Island Abyss */}
          <points geometry={waterfallGeo}>
            <shaderMaterial
              ref={waterfallMatRef}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              uniforms={{ uTime: { value: 0 } }}
              vertexShader={`
                uniform float uTime;
                attribute float aSeed;
                varying float vAlpha;
                void main() {
                  vec3 pos = position;
                  float fall = fract(uTime * 0.42 + aSeed);
                  pos.y -= fall * 3.1;
                  pos.x += sin(fall * 4.0 + aSeed * 6.28) * 0.14;
                  vAlpha = sin(fall * 3.14159) * 0.85;
                  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
                  gl_Position = projectionMatrix * mv;
                  gl_PointSize = clamp(24.0 / -mv.z, 2.0, 5.5);
                }
              `}
              fragmentShader={`
                varying float vAlpha;
                void main() {
                  float d = length(gl_PointCoord - vec2(0.5));
                  if (d > 0.5) discard;
                  vec3 col = mix(vec3(0.22, 0.74, 0.97), vec3(0.87, 0.78, 0.62), vAlpha);
                  gl_FragColor = vec4(col, smoothstep(0.5, 0.08, d) * vAlpha);
                }
              `}
            />
          </points>

          {/* Orbiting Mini Patrol Drone */}
          <group ref={patrolDroneRef}>
            <mesh>
              <octahedronGeometry args={[0.11, 0]} />
              <meshStandardMaterial color="#181310" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.19, 0.012, 8, 24]} />
              <meshBasicMaterial color={CYBER_ACCENT} />
            </mesh>
          </group>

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
  const moonPivotsRef = useRef<Array<THREE.Group | null>>([]);
  const sunRef = useRef<THREE.Mesh>(null);
  const sunMatRef = useRef<THREE.ShaderMaterial>(null);
  const asteroidRef = useRef<THREE.Points>(null);

  const { galaxyGeo, asteroidGeo } = useMemo(() => {
    const count = 4800;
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

    const astCount = 460;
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
    const w = chapterWeight(p, 1.48, 1.92, 2.5, 2.95);

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.32, 0.88, w);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(1.78, 0.14, 0);
      rootRef.current.rotation.x = 0.44 + pointerRef.current.y * 0.14;
      rootRef.current.rotation.y = pointerRef.current.x * 0.22;
    }

    if (galaxyRef.current) galaxyRef.current.rotation.y = t * 0.05;
    if (asteroidRef.current) asteroidRef.current.rotation.y = -t * 0.08;
    if (sunRef.current) sunRef.current.scale.setScalar(1 + Math.sin(t * 1.8) * 0.045);
    if (sunMatRef.current) sunMatRef.current.uniforms.uTime.value = t;

    pivotsRef.current.forEach((pivot, idx) => {
      if (!pivot) return;
      const spec = DOMAIN_PLANETS[idx];
      pivot.rotation.y = t * spec.speed * 0.45 + idx * 1.3;
    });
    moonPivotsRef.current.forEach((mp, idx) => {
      if (mp) mp.rotation.y = t * (1.8 + idx * 0.45);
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

      {/* Boiling GLSL Solar Plasma Core & Volumetric Corona */}
      <mesh ref={sunRef}>
        <sphereGeometry args={[0.48, 36, 36]} />
        <shaderMaterial
          ref={sunMatRef}
          uniforms={{ uTime: { value: 0 } }}
          vertexShader={`
            varying vec3 vPos;
            varying vec3 vNormal;
            void main() {
              vPos = position;
              vNormal = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uTime;
            varying vec3 vPos;
            varying vec3 vNormal;
            void main() {
              float plasma = sin(vPos.x * 9.0 + uTime * 2.2) * cos(vPos.y * 9.0 - uTime * 1.7) + sin(vPos.z * 11.0 + uTime * 2.6) * 0.5;
              float core = smoothstep(-0.6, 1.1, plasma);
              vec3 deepAmber = vec3(0.95, 0.45, 0.08);
              vec3 brightGold = vec3(1.15, 0.88, 0.36);
              vec3 col = mix(deepAmber, brightGold, core);
              float rim = pow(1.0 - abs(vNormal.z), 2.0) * 0.45;
              gl_FragColor = vec4(col + rim, 1.0);
            }
          `}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.76, 24, 24]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.18} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.08, 24, 24]} />
        <meshBasicMaterial color="#f59e0b" transparent opacity={0.06} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>

      {/* Asteroid Belt */}
      <points ref={asteroidRef} geometry={asteroidGeo}>
        <pointsMaterial size={0.032} color={GOLD_LIGHT} transparent opacity={0.7} />
      </points>

      {/* 5 Orbiting Security Domain Planets + Moons */}
      {DOMAIN_PLANETS.map((pl, idx) => {
        const active = focusedDomainIdx === idx;
        return (
          <group key={idx}>
            <mesh rotation={[Math.PI / 2 + pl.zTilt, 0, 0]}>
              <torusGeometry args={[pl.orbit, active ? 0.016 : 0.006, 8, 96]} />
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
                {active && (
                  <mesh>
                    <sphereGeometry args={[pl.size * 1.65, 20, 20]} />
                    <meshBasicMaterial color={pl.color} transparent opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} />
                  </mesh>
                )}
                {pl.ring && (
                  <>
                    <mesh rotation={[Math.PI / 2.6, 0.2, 0]}>
                      <ringGeometry args={[pl.size * 1.45, pl.size * 2.15, 40]} />
                      <meshBasicMaterial color={GOLD_LIGHT} transparent opacity={0.55} side={THREE.DoubleSide} />
                    </mesh>
                    <group
                      ref={(el) => {
                        moonPivotsRef.current[idx] = el;
                      }}
                    >
                      <mesh position={[pl.size * 2.35, 0.06, 0]}>
                        <sphereGeometry args={[0.042, 12, 12]} />
                        <meshStandardMaterial color="#f4efe8" emissive={GOLD_LIGHT} emissiveIntensity={0.6} />
                      </mesh>
                    </group>
                  </>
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
// === ACT IV: CUSTOM GLSL FERROFLUID QUANTUM CORE & VOLUMETRIC FLUX LABS ===
const LabsParticleSphereChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  selectedCategory: string;
  onOpenLab: (lab: LabProject) => void;
}> = ({ scrollRef, pointerRef, selectedCategory, onOpenLab }) => {
  const rootRef = useRef<THREE.Group>(null);
  const ferroMatRef = useRef<THREE.ShaderMaterial>(null);
  const coronaMatRef = useRef<THREE.ShaderMaterial>(null);
  const ribbonMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const ribbonMeshesRef = useRef<Array<THREE.Mesh | null>>([]);
  const cardsRef = useRef<Array<THREE.Group | null>>([]);
  const showCardsRef = useRef(false);
  const [showCards, setShowCards] = React.useState(false);

  const categoryColor = useMemo(() => {
    if (selectedCategory === 'SOC / Blue Team') return '#f59e0b';
    if (selectedCategory === 'Network & DFIR') return '#38bdf8';
    if (selectedCategory === 'AppSec / Offensive') return '#fb7185';
    if (selectedCategory === 'System Hardening') return '#34d399';
    return '#dec89f';
  }, [selectedCategory]);

  const categoryFreq = useMemo(() => {
    if (selectedCategory === 'SOC / Blue Team') return 1.25;
    if (selectedCategory === 'Network & DFIR') return 1.55;
    if (selectedCategory === 'AppSec / Offensive') return 1.85;
    if (selectedCategory === 'System Hardening') return 1.1;
    return 1.38;
  }, [selectedCategory]);

  const ferroUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uAccent: { value: new THREE.Color('#dec89f') },
      uFreq: { value: 1.38 },
    }),
    []
  );

  // Delicate outer micro-spark corona orbiting the ferrofluid sculpture
  const coronaGeo = useMemo(() => {
    const count = 420;
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = 1.48 + Math.random() * 0.85;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);
      phase[i] = Math.random() * Math.PI * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    return g;
  }, []);

  // 3 Sculptural Lissajous Orbital Energy Ribbons
  const fluxRibbonGeos = useMemo(() => {
    return [0, 1, 2].map((idx) => {
      const pts: THREE.Vector3[] = [];
      const steps = 96;
      const rx = 1.42 + idx * 0.16;
      const ry = 1.12 + (idx === 1 ? 0.28 : 0.08);
      const rz = 1.38 + (2 - idx) * 0.14;
      for (let s = 0; s < steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        pts.push(
          new THREE.Vector3(
            Math.cos(a + idx * 1.05) * rx,
            Math.sin(a * 2.0 + idx * 1.4) * 0.42 + Math.sin(a) * ry * 0.55,
            Math.sin(a + idx * 1.05) * rz
          )
        );
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 110, 0.011, 8, true);
    });
  }, []);

  const cardPositions: Array<[number, number, number]> = useMemo(
    () => [
      [-1.18, 1.04, 0.36],
      [1.14, 0.96, 0.28],
      [-1.15, -0.98, 0.42],
      [1.16, -1.0, 0.32],
    ],
    []
  );

  const tetherGeos = useMemo(
    () =>
      cardPositions.map(
        (pos, idx) =>
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(pos[0] * 0.32, pos[1] * 0.32, 0),
              new THREE.Vector3(pos[0] * 0.62, pos[1] * 0.72 + (idx % 2 === 0 ? 0.18 : -0.18), pos[2] * 0.5),
              new THREE.Vector3(pos[0], pos[1], pos[2]),
            ]),
            24,
            0.007,
            6,
            false
          )
      ),
    [cardPositions]
  );

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollRef.current;
    const w = chapterWeight(p, 2.5, 2.95, 3.5, 3.92);

    const nextShow = w > 0.55;
    if (nextShow !== showCardsRef.current) {
      showCardsRef.current = nextShow;
      setShowCards(nextShow);
    }

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.35, 0.98, w);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(2.02, 0.02, 0);
      rootRef.current.rotation.y = pointerRef.current.x * 0.24;
      rootRef.current.rotation.x = pointerRef.current.y * 0.14;
    }

    if (ferroMatRef.current) {
      ferroMatRef.current.uniforms.uTime.value = t;
      ferroMatRef.current.uniforms.uMouse.value.lerp(
        new THREE.Vector2(pointerRef.current.x, pointerRef.current.y),
        0.1
      );
      ferroMatRef.current.uniforms.uAccent.value.lerp(new THREE.Color(categoryColor), 0.07);
      ferroMatRef.current.uniforms.uFreq.value = THREE.MathUtils.lerp(
        ferroMatRef.current.uniforms.uFreq.value,
        categoryFreq,
        0.07
      );
    }

    if (coronaMatRef.current) {
      coronaMatRef.current.uniforms.uTime.value = t;
      coronaMatRef.current.uniforms.uAccent.value.lerp(new THREE.Color(categoryColor), 0.07);
    }

    ribbonMeshesRef.current.forEach((rm, idx) => {
      if (!rm) return;
      rm.rotation.y += dt * (0.14 + idx * 0.06) * (idx % 2 === 0 ? 1 : -1);
      rm.rotation.x = Math.sin(t * 0.3 + idx * 1.2) * 0.22;
    });

    ribbonMatsRef.current.forEach((mat) => {
      if (!mat) return;
      mat.uniforms.uTime.value = t;
      mat.uniforms.uAccent.value.lerp(new THREE.Color(categoryColor), 0.07);
    });

    cardsRef.current.forEach((card, idx) => {
      if (!card) return;
      card.position.y = cardPositions[idx][1] + Math.sin(t * 1.15 + idx * 1.5) * 0.075;
    });
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={0.95} />
      <pointLight position={[2.2, 3.2, 4]} intensity={3.2} color={GOLD_LIGHT} />
      <pointLight position={[-2.2, -2, 2.2]} intensity={2.2} color={CYBER_ACCENT} />

      {/* Hero Custom GLSL Sculptural Ferrofluid Liquid-Obsidian & Molten-Gold Core */}
      <mesh>
        <sphereGeometry args={[0.98, 128, 128]} />
        <shaderMaterial
          ref={ferroMatRef}
          uniforms={ferroUniforms}
          vertexShader={`
            uniform float uTime;
            uniform vec2 uMouse;
            uniform float uFreq;
            varying vec3 vNormal;
            varying vec3 vViewPos;
            varying float vDisp;

            float ferroField(vec3 p, float t, vec2 m, float freq) {
              float t1 = t * 0.95;
              float w1 = sin(p.x * 3.4 * freq + t1 + p.y * 2.5) * cos(p.z * 3.2 * freq - t1 * 0.85);
              float w2 = sin((p.y * 5.2 - p.x * 3.6) * freq - t1 * 1.4) * cos(p.z * 4.1 + t1);
              float w3 = sin(length(p.xy - m * 0.6) * 7.2 - t * 2.2) * 0.28;
              float spike = pow(max(0.0, 0.5 + 0.5 * w1), 2.8) * 0.24 + w2 * 0.075 + w3 * 0.05;
              return spike;
            }

            vec3 displacedPoint(vec3 p) {
              float d = ferroField(p, uTime, uMouse, uFreq);
              return p * (1.0 + d);
            }

            void main() {
              vec3 n = normalize(position);
              vec3 up = abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
              vec3 tangent = normalize(cross(up, n));
              vec3 bitangent = normalize(cross(n, tangent));

              float eps = 0.018;
              vec3 p0 = displacedPoint(position);
              vec3 p1 = displacedPoint(normalize(position + tangent * eps) * length(position));
              vec3 p2 = displacedPoint(normalize(position + bitangent * eps) * length(position));

              vec3 analyticNormal = normalize(cross(p1 - p0, p2 - p0));
              if (dot(analyticNormal, n) < 0.0) analyticNormal = -analyticNormal;

              vDisp = length(p0) - length(position);
              vec4 mv = modelViewMatrix * vec4(p0, 1.0);
              vViewPos = -mv.xyz;
              vNormal = normalize(normalMatrix * analyticNormal);
              gl_Position = projectionMatrix * mv;
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec3 uAccent;
            varying vec3 vNormal;
            varying vec3 vViewPos;
            varying float vDisp;

            void main() {
              vec3 N = normalize(vNormal);
              vec3 V = normalize(vViewPos);
              vec3 L1 = normalize(vec3(1.8, 2.4, 3.2));
              vec3 L2 = normalize(vec3(-2.6, -1.5, 1.4));

              float NdotV = max(dot(N, V), 0.0);
              float fresnel = pow(1.0 - NdotV, 4.0);

              vec3 H1 = normalize(L1 + V);
              float spec1 = pow(max(dot(N, H1), 0.0), 110.0);
              vec3 H2 = normalize(L2 + V);
              float spec2 = pow(max(dot(N, H2), 0.0), 64.0);

              float crest = smoothstep(0.11, 0.28, vDisp);
              float vein = smoothstep(0.055, 0.0, abs(fract(vDisp * 16.0 - uTime * 0.35) - 0.5));

              vec3 obsidian = vec3(0.022, 0.018, 0.016);
              vec3 moltenGold = vec3(0.92, 0.72, 0.36);
              vec3 cyberCyan = vec3(0.16, 0.72, 0.98);

              vec3 col = obsidian;
              col = mix(col, moltenGold * 0.38, crest * 0.55);
              col += mix(uAccent, cyberCyan, 0.3) * fresnel * 1.05;
              col += vec3(1.0, 0.94, 0.8) * spec1 * 1.45;
              col += cyberCyan * spec2 * 0.75;
              col += mix(moltenGold, uAccent, 0.5) * vein * (0.28 + 0.65 * fresnel);

              gl_FragColor = vec4(col, 1.0);
            }
          `}
        />
      </mesh>

      {/* 3 Animated Volumetric Lissajous Flux Ribbons */}
      {fluxRibbonGeos.map((geo, idx) => (
        <mesh
          key={idx}
          geometry={geo}
          ref={(el) => {
            ribbonMeshesRef.current[idx] = el;
          }}
        >
          <shaderMaterial
            ref={(el) => {
              ribbonMatsRef.current[idx] = el;
            }}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            uniforms={{
              uTime: { value: 0 },
              uSpeed: { value: 0.32 + idx * 0.14 },
              uAccent: { value: new THREE.Color('#dec89f') },
              uIsCyan: { value: idx === 1 ? 1.0 : 0.0 },
            }}
            vertexShader={`
              varying vec2 vUv;
              void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `}
            fragmentShader={`
              uniform float uTime;
              uniform float uSpeed;
              uniform vec3 uAccent;
              uniform float uIsCyan;
              varying vec2 vUv;
              void main() {
                float p = fract(vUv.x * 2.0 - uTime * uSpeed);
                float streak = smoothstep(0.32, 0.0, abs(p - 0.5));
                vec3 cyan = vec3(0.22, 0.74, 0.97);
                vec3 baseCol = mix(uAccent, cyan, uIsCyan * 0.75);
                gl_FragColor = vec4(baseCol * (0.9 + streak * 1.1), 0.14 + streak * 0.72);
              }
            `}
          />
        </mesh>
      ))}

      {/* Subtle Orbiting Photon Corona */}
      <points geometry={coronaGeo}>
        <shaderMaterial
          ref={coronaMatRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={{
            uTime: { value: 0 },
            uAccent: { value: new THREE.Color('#dec89f') },
          }}
          vertexShader={`
            uniform float uTime;
            attribute float aPhase;
            varying float vTwinkle;
            void main() {
              float a = uTime * 0.12 + aPhase * 0.1;
              mat2 rot = mat2(cos(a), -sin(a), sin(a), cos(a));
              vec3 pos = position;
              pos.xz = rot * pos.xz;
              vec4 mv = modelViewMatrix * vec4(pos, 1.0);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = clamp(16.0 / -mv.z, 1.5, 4.2);
              vTwinkle = 0.4 + 0.6 * sin(uTime * 2.2 + aPhase);
            }
          `}
          fragmentShader={`
            uniform vec3 uAccent;
            varying float vTwinkle;
            void main() {
              float d = length(gl_PointCoord - vec2(0.5));
              if (d > 0.5) discard;
              float a = smoothstep(0.5, 0.05, d) * vTwinkle * 0.75;
              gl_FragColor = vec4(uAccent, a);
            }
          `}
        />
      </points>

      {/* Luminous Energy Tethers to Floating Lab Tablets */}
      {tetherGeos.map((geo, idx) => (
        <mesh key={idx} geometry={geo}>
          <meshBasicMaterial color={idx % 2 === 0 ? GOLD_LIGHT : CYBER_ACCENT} transparent opacity={0.28} />
        </mesh>
      ))}

      {/* 4 Clickable 3D Floating Project Tablets */}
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

// === ACT VI: SURREAL ECLIPSE HORIZON, TORII ARCH GATES & INFINITE-LOOP WALKING ROBO SPIDEY ===
// === ACT VI: SEAMLESS INFINITE HORIZON LOOP, DISTANT ECLIPSE & BLINKING ROBO SPIDEY ===
const ContactObservatoryChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  robotGait: RobotGait;
  onCycleRobotGait: () => void;
}> = ({ scrollRef, pointerRef, robotGait, onCycleRobotGait }) => {
  const rootRef = useRef<THREE.Group>(null);
  const walkerWorldRef = useRef<THREE.Group>(null);
  const gridMatRef = useRef<THREE.ShaderMaterial>(null);
  const wireOceanMatRef = useRef<THREE.ShaderMaterial>(null);
  const eclipseMatRef = useRef<THREE.ShaderMaterial>(null);
  const eclipseRingRef = useRef<THREE.Mesh>(null);
  const ribRefs = useRef<Array<THREE.Mesh | null>>([]);
  const archRefs = useRef<Array<THREE.Group | null>>([]);
  const archMatsRef = useRef<Array<Array<{ mat: THREE.Material; baseOpacity: number }>>>([]);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const travelRef = useRef(0);
  const speedRef = useRef(1.78);

  const gridGeo = useMemo(() => {
    const colsX = 32;
    const colsZ = 44;
    const pos = new Float32Array(colsX * colsZ * 3);
    let ptr = 0;
    for (let x = 0; x < colsX; x++) {
      for (let z = 0; z < colsZ; z++) {
        pos[ptr++] = (x / (colsX - 1) - 0.5) * 26.0;
        pos[ptr++] = -0.86;
        pos[ptr++] = -28.0 + (z / (colsZ - 1)) * 34.0;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uTravel: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
    }),
    []
  );

  const ribCount = 28;
  const archCount = 10;

  // Cache arch materials once on mount so opacity fades seamlessly in horizon mist without scale-popping
  useEffect(() => {
    archMatsRef.current = archRefs.current.map((grp) => {
      if (!grp) return [];
      const collected: Array<{ mat: THREE.Material; baseOpacity: number }> = [];
      grp.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (!m) return;
          const baseOp = typeof m.userData.baseOpacity === 'number' ? m.userData.baseOpacity : m.opacity;
          m.userData.baseOpacity = baseOp;
          m.transparent = true;
          collected.push({ mat: m, baseOpacity: baseOp });
        });
      });
      return collected;
    });
  }, []);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollRef.current;
    const w = THREE.MathUtils.smoothstep(p, 4.5, 4.92);

    const targetSpeed =
      robotGait === 'Run' ? 3.1 : robotGait === 'Walk' ? 1.82 : robotGait === 'Jump' ? 0.95 : 0;
    speedRef.current = THREE.MathUtils.lerp(speedRef.current, targetSpeed, 0.09);

    if (w > 0.02) {
      travelRef.current += dt * speedRef.current;
    }

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.55, 1.0, w);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(1.75, -0.18, 0);
    }

    if (walkerWorldRef.current) {
      walkerWorldRef.current.rotation.y = -0.36 + pointerRef.current.x * 0.14;
      walkerWorldRef.current.rotation.x = 0.04 + pointerRef.current.y * 0.045;
    }

    if (gridMatRef.current) {
      gridMatRef.current.uniforms.uTime.value = t;
      gridMatRef.current.uniforms.uTravel.value = travelRef.current;
      gridMatRef.current.uniforms.uMouse.value.set(pointerRef.current.x, pointerRef.current.y);
    }
    if (wireOceanMatRef.current) {
      wireOceanMatRef.current.uniforms.uTime.value = t;
      wireOceanMatRef.current.uniforms.uTravel.value = travelRef.current;
    }
    if (eclipseMatRef.current) {
      eclipseMatRef.current.uniforms.uTime.value = t;
    }
    if (eclipseRingRef.current) {
      eclipseRingRef.current.rotation.z = t * 0.14;
    }

    // 28 walkway crossties continuously cycling from deep horizon (-30) through foreground (+8)
    const ribSpan = 38.0;
    const ribMin = -30.0;
    ribRefs.current.forEach((rib, idx) => {
      if (!rib) return;
      const baseZ = (idx / ribCount) * ribSpan;
      const wrappedZ = ((((baseZ - travelRef.current) % ribSpan) + ribSpan) % ribSpan) + ribMin;
      rib.position.z = wrappedZ;
      const farFade = THREE.MathUtils.smoothstep(wrappedZ, -30.0, -17.0);
      const nearFade = THREE.MathUtils.smoothstep(8.0, 2.2, wrappedZ);
      (rib.material as THREE.MeshBasicMaterial).opacity = farFade * nearFade * 0.44;
    });

    // 10 constant-scale horizon portals emerging out of distant haze (-31.5 -> -21.0) and dissolving cleanly behind Robo Spidey (-5.4 -> -2.0)
    const aSpan = 29.5;
    const zMin = -31.5;
    archRefs.current.forEach((arch, idx) => {
      if (!arch) return;
      const baseZ = (idx / archCount) * aSpan;
      const wrappedZ = ((((baseZ - travelRef.current) % aSpan) + aSpan) % aSpan) + zMin;
      arch.position.set(0, -0.84, wrappedZ);

      const backFade = THREE.MathUtils.smoothstep(wrappedZ, zMin, zMin + 9.5);
      const frontFade = THREE.MathUtils.smoothstep(-2.0, -5.4, wrappedZ);
      const visAlpha = backFade * frontFade;

      arch.visible = visAlpha > 0.01;
      const list = archMatsRef.current[idx];
      if (list) {
        for (let m = 0; m < list.length; m++) {
          list[m].mat.opacity = list[m].baseOpacity * visAlpha;
        }
      }
    });

    if (pulseRingRef.current) {
      const cycle = (travelRef.current * 0.95) % 1;
      const activeScale = speedRef.current > 0.1 ? 0.45 + cycle * 0.95 : 0.65;
      pulseRingRef.current.scale.setScalar(activeScale);
      (pulseRingRef.current.material as THREE.MeshBasicMaterial).opacity =
        speedRef.current > 0.1 ? (1 - cycle) * 0.36 : 0.14;
    }
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={1.15} />
      <directionalLight position={[4, 7, 5]} intensity={1.9} color="#fff7eb" />
      <pointLight position={[-2, 3, 3]} intensity={3.2} color={GOLD_LIGHT} />
      <pointLight position={[2, 2, -6]} intensity={2.4} color={CYBER_ACCENT} />

      <group ref={walkerWorldRef}>
        {/* Deep Horizon Eclipse Sun anchored far behind all terrain & arches */}
        <group position={[0, 3.05, -34]}>
          <mesh>
            <planeGeometry args={[15.5, 15.5]} />
            <shaderMaterial
              ref={eclipseMatRef}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              uniforms={{ uTime: { value: 0 } }}
              vertexShader={`
                varying vec2 vUv;
                void main() {
                  vUv = uv;
                  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
              `}
              fragmentShader={`
                uniform float uTime;
                varying vec2 vUv;
                void main() {
                  vec2 p = (vUv - 0.5) * 2.0;
                  float r = length(p);
                  float ang = atan(p.y, p.x);
                  float flare = sin(ang * 8.0 + uTime * 1.1) * 0.02 + cos(ang * 5.0 - uTime * 0.7) * 0.016;
                  float rim = exp(-pow((r - (0.45 + flare)) * 10.5, 2.0));
                  float halo = exp(-max(0.0, r - 0.4) * 3.2) * 0.44;
                  float innerDark = smoothstep(0.34, 0.44, r);
                  vec3 col = mix(vec3(0.92, 0.62, 0.24), vec3(0.22, 0.74, 0.97), 0.5 + 0.5 * sin(ang + uTime * 0.4));
                  float alpha = (rim * 0.85 + halo) * innerDark * smoothstep(1.0, 0.52, r);
                  gl_FragColor = vec4(col * 1.15, alpha);
                }
              `}
            />
          </mesh>
          <mesh ref={eclipseRingRef}>
            <torusGeometry args={[4.05, 0.036, 12, 96]} />
            <meshBasicMaterial color={GOLD_LIGHT} transparent opacity={0.34} />
          </mesh>
        </group>

        {/* Seamless 54x54m Endless Scrolling Wireframe Terrain Sea (no visible edges) */}
        <mesh position={[0, -0.92, -12]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[54, 54, 72, 72]} />
          <shaderMaterial
            ref={wireOceanMatRef}
            wireframe
            transparent
            depthWrite={false}
            uniforms={{ uTime: { value: 0 }, uTravel: { value: 0 } }}
            vertexShader={`
              uniform float uTime;
              uniform float uTravel;
              varying float vMask;
              void main() {
                vec3 pos = position;
                float worldZ = pos.y - uTravel;
                float corridor = smoothstep(1.15, 3.2, abs(pos.x));
                float ridge = sin(pos.x * 0.85) * cos(worldZ * 0.65) * 0.68 + sin(pos.x * 0.38 - worldZ * 0.35) * 0.42;
                pos.z += ridge * corridor;

                float planeZ = -pos.y - 12.0;
                float backFade = smoothstep(-35.0, -16.0, planeZ);
                float frontFade = smoothstep(10.5, 2.5, planeZ);
                float sideFade = smoothstep(24.0, 6.5, abs(pos.x));
                vMask = corridor * backFade * frontFade * sideFade;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
              }
            `}
            fragmentShader={`
              varying float vMask;
              void main() {
                gl_FragColor = vec4(0.72, 0.54, 0.24, vMask * 0.24);
              }
            `}
          />
        </mesh>

        {/* Infinite-Scrolling Surreal Particle Dune Sea */}
        <points geometry={gridGeo}>
          <shaderMaterial
            ref={gridMatRef}
            transparent
            depthWrite={false}
            uniforms={uniforms}
            vertexShader={`
              uniform float uTime;
              uniform float uTravel;
              uniform vec2 uMouse;
              varying float vHeight;
              varying float vFade;
              void main() {
                vec3 pos = position;
                float span = 34.0;
                float zMin = -28.0;
                float wz = mod(pos.z - uTravel - zMin, span) + zMin;
                pos.z = wz;

                float pathMask = smoothstep(1.0, 2.8, abs(pos.x));
                float worldCoordZ = wz + uTravel;
                float dune = sin(pos.x * 0.85) * cos(worldCoordZ * 0.65) * 0.58 * pathMask;
                float d = length(vec2(pos.x, wz) - uMouse * 2.4);
                float ripple = exp(-d * 0.5) * 0.32;

                pos.y += dune + ripple;
                vHeight = dune + ripple;
                float backFade = smoothstep(-28.0, -14.0, wz);
                float frontFade = smoothstep(6.0, 1.5, wz);
                float sideFade = smoothstep(12.5, 3.8, abs(pos.x));
                vFade = backFade * frontFade * sideFade;

                vec4 mv = modelViewMatrix * vec4(pos, 1.0);
                gl_Position = projectionMatrix * mv;
                gl_PointSize = clamp(24.0 / -mv.z, 1.6, 5.5);
              }
            `}
            fragmentShader={`
              varying float vHeight;
              varying float vFade;
              void main() {
                float dist = length(gl_PointCoord - vec2(0.5));
                if (dist > 0.5) discard;
                float glow = smoothstep(0.5, 0.08, dist);
                vec3 gold = vec3(0.82, 0.62, 0.30);
                vec3 cyan = vec3(0.22, 0.74, 0.97);
                vec3 col = mix(gold, cyan, clamp(vHeight * 1.6 + 0.25, 0.0, 1.0));
                gl_FragColor = vec4(col, glow * vFade * 0.85);
              }
            `}
          />
        </points>

        {/* Continuous 40m Horizon-Faded Runway Guide Rails */}
        {[-0.95, 0.95].map((rx) => (
          <mesh key={rx} position={[rx, -0.82, -11]}>
            <boxGeometry args={[0.026, 0.014, 40.0]} />
            <shaderMaterial
              transparent
              depthWrite={false}
              vertexShader={`
                varying float vWorldZ;
                void main() {
                  vec4 wp = modelMatrix * vec4(position, 1.0);
                  vWorldZ = wp.z;
                  gl_Position = projectionMatrix * viewMatrix * wp;
                }
              `}
              fragmentShader={`
                varying float vWorldZ;
                void main() {
                  float backFade = smoothstep(-30.0, -16.0, vWorldZ);
                  float frontFade = smoothstep(8.2, 2.2, vWorldZ);
                  gl_FragColor = vec4(0.87, 0.78, 0.62, backFade * frontFade * 0.45);
                }
              `}
            />
          </mesh>
        ))}

        {/* 28 Infinite-Scrolling Runway Crossties fading gently into the horizon */}
        {Array.from({ length: ribCount }, (_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              ribRefs.current[i] = el;
            }}
            position={[0, -0.82, 0]}
          >
            <boxGeometry args={[1.88, 0.012, 0.045]} />
            <meshBasicMaterial color={i % 3 === 0 ? CYBER_ACCENT : GOLD} transparent opacity={0.42} />
          </mesh>
        ))}

        {/* 10 Constant-Scale Architectural Horizon Portals fading cleanly out of distance fog */}
        {Array.from({ length: archCount }, (_, i) => (
          <group
            key={i}
            ref={(el) => {
              archRefs.current[i] = el;
            }}
          >
            {[-2.25, 2.25].map((lx) => (
              <mesh key={lx} position={[lx, 1.68, 0]}>
                <cylinderGeometry args={[0.048, 0.08, 3.36, 10]} />
                <meshStandardMaterial color="#18120f" roughness={0.4} metalness={0.6} transparent opacity={0.95} />
              </mesh>
            ))}
            <mesh position={[0, 3.34, 0]}>
              <boxGeometry args={[5.1, 0.11, 0.16]} />
              <meshStandardMaterial color="#1f1713" roughness={0.35} metalness={0.65} transparent opacity={0.95} />
            </mesh>
            <mesh position={[0, 3.16, 0]}>
              <boxGeometry args={[4.55, 0.028, 0.08]} />
              <meshBasicMaterial color={i % 2 === 0 ? GOLD_LIGHT : CYBER_ACCENT} transparent opacity={0.78} />
            </mesh>
            <mesh position={[0, 2.86, 0]}>
              <octahedronGeometry args={[0.095, 0]} />
              <meshStandardMaterial
                color={i % 2 === 0 ? GOLD_LIGHT : CYBER_ACCENT}
                emissive={i % 2 === 0 ? GOLD : CYBER_ACCENT}
                emissiveIntensity={1.85}
                transparent
                opacity={0.95}
              />
            </mesh>
          </group>
        ))}

        {/* Synchronized Footfall Resonance Ring */}
        <mesh ref={pulseRingRef} position={[0, -0.8, 0.08]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.52, 0.64, 36]} />
          <meshBasicMaterial color={GOLD_LIGHT} transparent opacity={0.34} side={THREE.DoubleSide} />
        </mesh>

        {/* Poly Pizza CC0 Animated Rigged Robo Spidey Walking Forward (+Z) */}
        <group position={[0, -0.78, 0]}>
          <Suspense
            fallback={
              <mesh position={[0, 0.9, 0]}>
                <capsuleGeometry args={[0.35, 0.9, 8, 16]} />
                <meshStandardMaterial color={GOLD} />
              </mesh>
            }
          >
            <AnimatedRobotMascot activeAnim={robotGait} onInteract={onCycleRobotGait} />
          </Suspense>
        </group>
      </group>
    </group>
  );
};

// === CINEMATIC MULTI-WORLD CAMERA RIG ===
const CameraRig: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  cyberFocusKey: CyberFocusKey;
  vaultFocusRef: React.MutableRefObject<THREE.Vector3>;
}> = ({ scrollRef, pointerRef, cyberFocusKey, vaultFocusRef }) => {
  const { camera } = useThree();
  const lookTarget = useMemo(() => new THREE.Vector3(0, 0, 0), []);

  useFrame(() => {
    const p = scrollRef.current;
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    const toLand = THREE.MathUtils.smoothstep(p, 0.2, 0.92);
    const toSpace = THREE.MathUtils.smoothstep(p, 1.48, 1.98);
    const toLabs = THREE.MathUtils.smoothstep(p, 2.5, 2.98);
    const toVault = THREE.MathUtils.smoothstep(p, 3.5, 3.98);
    const toContact = THREE.MathUtils.smoothstep(p, 4.5, 4.98);

    // Dreamy FOV breathing during portal transitions
    const perspCam = camera as THREE.PerspectiveCamera;
    if (perspCam.fov !== undefined) {
      const frac = Math.max(0, p) - Math.floor(Math.max(0, p));
      const portalPulse = Math.pow(Math.sin(frac * Math.PI), 1.4);
      const desiredFov = 42 + portalPulse * 5.2;
      if (Math.abs(perspCam.fov - desiredFov) > 0.04) {
        perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, desiredFov, 0.09);
        perspCam.updateProjectionMatrix();
      }
    }

    let landX: number;
    let landY: number;
    let landZ: number;
    let landLookX = -1.75;
    let landLookY = 0.25;
    let landLookZ = 0;

    if (cyberFocusKey && p > 0.55 && p < 1.65) {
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

    const vAnchor = vaultFocusRef.current;

    const portPos = [0, 0.08, 4.35];
    const spacePos = [px * 0.35, 0.32 + py * 0.25, 6.8];
    const labsPos = [px * 0.28, 0.15 + py * 0.22, 6.4];
    const vaultPos = [vAnchor.x * 0.4 + px * 0.45 + 0.1, 3.55 + py * 0.3, vAnchor.z * 0.28 + 11.4];
    const contactPos = [px * 0.32, 0.82 + py * 0.22, 6.45];

    let targetX = THREE.MathUtils.lerp(portPos[0], landX, toLand);
    let targetY = THREE.MathUtils.lerp(portPos[1], landY, toLand);
    let targetZ = THREE.MathUtils.lerp(portPos[2], landZ, toLand);

    targetX = THREE.MathUtils.lerp(targetX, spacePos[0], toSpace);
    targetY = THREE.MathUtils.lerp(targetY, spacePos[1], toSpace);
    targetZ = THREE.MathUtils.lerp(targetZ, spacePos[2], toSpace);

    targetX = THREE.MathUtils.lerp(targetX, labsPos[0], toLabs);
    targetY = THREE.MathUtils.lerp(targetY, labsPos[1], toLabs);
    targetZ = THREE.MathUtils.lerp(targetZ, labsPos[2], toLabs);

    targetX = THREE.MathUtils.lerp(targetX, vaultPos[0], toVault);
    targetY = THREE.MathUtils.lerp(targetY, vaultPos[1], toVault);
    targetZ = THREE.MathUtils.lerp(targetZ, vaultPos[2], toVault);

    targetX = THREE.MathUtils.lerp(targetX, contactPos[0], toContact);
    targetY = THREE.MathUtils.lerp(targetY, contactPos[1], toContact);
    targetZ = THREE.MathUtils.lerp(targetZ, contactPos[2], toContact);

    camera.position.x += (targetX - camera.position.x) * 0.08;
    camera.position.y += (targetY - camera.position.y) * 0.08;
    camera.position.z += (targetZ - camera.position.z) * 0.08;

    let lx = THREE.MathUtils.lerp(0, landLookX, toLand);
    let ly = THREE.MathUtils.lerp(0, landLookY, toLand);
    let lz = THREE.MathUtils.lerp(0, landLookZ, toLand);

    lx = THREE.MathUtils.lerp(lx, -0.15, toSpace);
    ly = THREE.MathUtils.lerp(ly, 0, toSpace);
    lz = THREE.MathUtils.lerp(lz, 0, toSpace);

    lx = THREE.MathUtils.lerp(lx, -0.1, toLabs);
    ly = THREE.MathUtils.lerp(ly, 0, toLabs);
    lz = THREE.MathUtils.lerp(lz, 0, toLabs);

    lx = THREE.MathUtils.lerp(lx, vAnchor.x * 0.45 + 0.35, toVault);
    ly = THREE.MathUtils.lerp(ly, 0.72, toVault);
    lz = THREE.MathUtils.lerp(lz, vAnchor.z * 0.35 - 0.5, toVault);

    lx = THREE.MathUtils.lerp(lx, -0.08, toContact);
    ly = THREE.MathUtils.lerp(ly, 0.08, toContact);
    lz = THREE.MathUtils.lerp(lz, 0, toContact);

    lookTarget.set(lx, ly, lz);
    camera.lookAt(lookTarget);
  });

  return null;
};

const CHAPTER_IDS = ['home', 'cyber-land', 'galaxy', 'labs', 'vault', 'contact'];

export const Unified3DStage: React.FC<Unified3DStageProps> = ({
  cyberFocusKey,
  onSelectCyberFocus,
  focusedDomainIdx,
  onSelectDomain,
  selectedLabCategory,
  onOpenLab,
  activeVaultZone,
  onSelectVaultZone,
  robotGait,
  onCycleRobotGait,
}) => {
  const scrollProgressRef = useRef(0);
  const pointerRef = useGlobalPointer();
  const vaultFocusRef = useRef(new THREE.Vector3(0, 0.72, -0.5));
  const theme = 'dark' as const;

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

  void PROFILE.focusAreas;

  return (
    <div className="canvas-backdrop" aria-hidden="true">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [0, 0.08, 4.35], fov: 42 }}
        gl={{ antialias: true, alpha: false }}
      >
        <SurrealAtmosphere theme={theme} scrollRef={scrollProgressRef} pointerRef={pointerRef} />
        <CameraRig
          scrollRef={scrollProgressRef}
          pointerRef={pointerRef}
          cyberFocusKey={cyberFocusKey}
          vaultFocusRef={vaultFocusRef}
        />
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
          selectedCategory={selectedLabCategory}
          onOpenLab={onOpenLab}
        />
        <DefenseVaultChapter3D
          scrollRef={scrollProgressRef}
          pointerRef={pointerRef}
          activeZoneId={activeVaultZone}
          onSelectZone={onSelectVaultZone}
          focusAnchorRef={vaultFocusRef}
        />
        <ContactObservatoryChapter3D
          scrollRef={scrollProgressRef}
          pointerRef={pointerRef}
          robotGait={robotGait}
          onCycleRobotGait={onCycleRobotGait}
        />
        <Sparkles count={48} scale={[11, 6, 11]} size={1.6} speed={0.22} color={GOLD_LIGHT} opacity={0.34} />
        <PostProcessingEffects scrollRef={scrollProgressRef} theme={theme} />
      </Canvas>
    </div>
  );
};
