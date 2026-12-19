import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, Html, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { LAB_PROJECTS, LabProject, PROFILE } from '../data/portfolioData';
import { soundEngine } from '../utils/soundEngine';
import {
  AnimatedRobotMascot,
  DefenseVaultChapter3D,
  RobotGait,
} from './DriveWorldComponents';
import { PostProcessingEffects } from './PostProcessingEffects';

export type CyberFocusKey = 'desk' | 'cpu' | 'server' | 'logs' | null;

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
  desk: { pos: [-0.6, 1.95, 3.0], look: [-0.1, 0.92, -0.22] },
  cpu: { pos: [2.7, 1.85, 2.4], look: [0.92, 0.88, -0.08] },
  server: { pos: [-3.4, 1.95, 2.15], look: [-1.82, 0.55, -0.58] },
  logs: { pos: [-2.15, 2.05, 2.65], look: [-0.95, 0.92, -0.25] },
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
      uPortalWarp: { value: 0 },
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
    const frac = Math.max(0, p) - Math.floor(Math.max(0, p));
    const warp = Math.pow(Math.sin(frac * Math.PI), 1.6);
    matRef.current.uniforms.uCyberMix.value = THREE.MathUtils.lerp(
      matRef.current.uniforms.uCyberMix.value,
      cyber,
      0.08
    );
    matRef.current.uniforms.uPortalWarp.value = THREE.MathUtils.lerp(
      matRef.current.uniforms.uPortalWarp.value,
      warp,
      0.12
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
          uniform float uPortalWarp;
          attribute float aOffset;
          attribute float aBand;
          varying float vAlpha;
          varying float vBand;

          void main() {
            vec3 pos = position;
            float wave = sin(uTime * 0.42 + aOffset + pos.x * 0.35);
            pos.y += wave * 0.48;
            pos.x += cos(uTime * 0.28 + aOffset) * 0.25;
            pos.z += uPortalWarp * (2.6 + fract(aOffset) * 2.4);

            float d = distance(pos.xy, uMouse);
            if (d < 2.8) {
              vec2 push = normalize(pos.xy - uMouse + vec2(0.0001));
              float force = (2.8 - d) / 2.8;
              pos.xy += push * force * force * 1.15;
              pos.z += force * 0.6;
            }

            vec4 mv = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp((22.0 / -mv.z) * (0.75 + 0.45 * sin(uTime * 1.3 + aOffset) + uPortalWarp * 0.55), 1.5, 9.5);
            vAlpha = (0.2 + 0.26 * (0.5 + 0.5 * sin(uTime * 0.9 + aOffset))) * (1.0 + uPortalWarp * 0.75);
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

      {/* Flowing Liquid Silk Aurora Canopy Shader (giant 4-edge faded field -> zero visible edges at any angle) */}
      <mesh position={[0, 1.5, -36]}>
        <planeGeometry args={[220, 120, 1, 1]} />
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
              float wave1 = sin(uv.x * 7.5 + uTime * 0.28 + uMouse.x * 0.5) * cos(uv.y * 5.0 - uTime * 0.22);
              float wave2 = sin(uv.x * 12.0 - uTime * 0.36 + uv.y * 4.0) * 0.5;
              float ribbon = smoothstep(0.18, 0.85, 0.5 + 0.5 * (wave1 * 0.65 + wave2 * 0.35));

              float horizon = exp(-pow((uv.y - 0.52 - uMouse.y * 0.04) * 3.4, 2.0));
              float vertFade = smoothstep(0.0, 0.3, uv.y) * smoothstep(1.0, 0.7, uv.y);
              float sideFade = smoothstep(0.0, 0.3, uv.x) * smoothstep(1.0, 0.7, uv.x);

              vec3 goldAurora = vec3(0.76, 0.54, 0.22);
              vec3 cyberAurora = vec3(0.18, 0.62, 0.92);
              vec3 violetAurora = vec3(0.48, 0.32, 0.82);

              float cosmicShift = clamp(sin(uRealmMix * 1.15) * 0.5 + 0.5, 0.0, 1.0);
              vec3 col = mix(goldAurora, mix(cyberAurora, violetAurora, cosmicShift * 0.55), uv.x * 0.65 + wave2 * 0.35);

              float alpha = ribbon * horizon * vertFade * sideFade * (uLightMode > 0.5 ? 0.09 : 0.2);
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
  const auraMatRef = useRef<THREE.ShaderMaterial>(null);
  const auraMeshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const cursorLightRef = useRef<THREE.PointLight>(null);
  const baseLightRef = useRef<THREE.AmbientLight>(null);
  const frontLightRef = useRef<THREE.DirectionalLight>(null);

  const auraUniforms = useMemo(
    () => ({
      uFade: { value: 1 },
      uTime: { value: 0 },
    }),
    []
  );

  const [albedoTex, depthTex, normalTex] = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const albedo = loader.load('./portrait/albedo.png');
    albedo.colorSpace = THREE.SRGBColorSpace;
    const depth = loader.load('./portrait/depth.png');
    const normal = loader.load('./portrait/normal.png');
    return [albedo, depth, normal];
  }, []);

  useFrame(({ clock, size }) => {
    const p = scrollRef.current;
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;
    const aspect = size.width / Math.max(1, size.height);
    const portraitMix = THREE.MathUtils.clamp((1.05 - aspect) / 0.5, 0, 1);

    const fade = 1 - THREE.MathUtils.smoothstep(p, 0.14, 0.68);
    const exitEase = 1 - fade;
    const visible = fade > 0.008;

    if (groupRef.current) {
      groupRef.current.visible = visible;
      groupRef.current.rotation.set(exitEase * 0.08, -exitEase * 0.14, 0);
      const baseX = THREE.MathUtils.lerp(0.62, 0.0, portraitMix);
      const baseY = THREE.MathUtils.lerp(-0.34, 0.88, portraitMix);
      groupRef.current.position.set(
        baseX - exitEase * 0.38,
        baseY + exitEase * 0.58,
        -exitEase * 2.2
      );
      const baseScale = THREE.MathUtils.lerp(0.88, 0.64, portraitMix);
      const sc = baseScale * (1 - exitEase * 0.22);
      groupRef.current.scale.set(sc, sc, sc);
    }

    if (matRef.current) {
      matRef.current.opacity = fade * fade;
    }

    if (auraMatRef.current) {
      auraMatRef.current.uniforms.uFade.value = fade;
      auraMatRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }

    if (auraMeshRef.current) {
      const auraScale = 1 + exitEase * 0.65;
      auraMeshRef.current.scale.set(auraScale, auraScale, 1);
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
        <mesh ref={auraMeshRef} position={[0, 0.12, -0.58]}>
          <planeGeometry args={[4.4, 4.4]} />
          <shaderMaterial
            ref={auraMatRef}
            uniforms={auraUniforms}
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
              uniform float uFade;
              uniform float uTime;
              varying vec2 vUv;
              void main() {
                float d = length(vUv - vec2(0.5)) * 2.0;
                float breathe = 0.94 + 0.06 * sin(uTime * 1.1);
                float glow = exp(-d * d * 3.8) * 0.24 * breathe * uFade;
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

// === ACT II: CYBER LAND — PROFESSIONAL KALI LINUX WORKSTATION & FIBER TOPOLOGY ===
function useCmatrixKaliTexture() {
  const { canvas, texture, drops, chars, kaliImg } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 432;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const cols = 48;
    const d = Array.from({ length: cols }, (_, i) => ({
      y: Math.random() * 432,
      speed: 78 + (i % 5) * 26 + Math.random() * 40,
      len: 10 + (i % 7) * 2,
      cyan: i % 9 === 0,
    }));
    const glyphPool = '01ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾊﾋﾌﾍﾎﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛ#$%@*+';
    const img = new Image();
    img.src = './kali-dragon.png';
    return { canvas: c, texture: t, drops: d, chars: glyphPool, kaliImg: img };
  }, []);

  useFrame((_, delta) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dt = Math.min(delta, 0.05);

    ctx.fillStyle = '#030705';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    const colW = canvas.width / drops.length;

    drops.forEach((drop, colIdx) => {
      drop.y += drop.speed * dt;
      if (drop.y - drop.len * 15 > canvas.height) {
        drop.y = -Math.random() * 60;
      }

      const x = colIdx * colW + 2;
      for (let k = 0; k < drop.len; k++) {
        const gy = drop.y - k * 15;
        if (gy < 0 || gy > canvas.height + 14) continue;
        const fade = 1 - k / drop.len;
        const ch = chars[Math.floor((colIdx * 13 + k * 7 + drop.y * 0.14) % chars.length)];
        if (k === 0) {
          ctx.fillStyle = drop.cyan ? 'rgba(210, 248, 255, 0.96)' : 'rgba(220, 255, 228, 0.95)';
        } else {
          ctx.fillStyle = drop.cyan
            ? `rgba(56, 189, 248, ${(fade * 0.68).toFixed(2)})`
            : `rgba(34, 197, 94, ${(fade * 0.72).toFixed(2)})`;
        }
        ctx.fillText(ch, x, gy);
      }
    });

    // Centered crisp cutout of the user's white Kali Linux dragon image on top of cmatrix
    if (kaliImg.complete && kaliImg.naturalWidth > 0) {
      const cx = canvas.width * 0.5;
      const cy = canvas.height * 0.49;
      const mask = ctx.createRadialGradient(cx, cy, 18, cx, cy, 155);
      mask.addColorStop(0, 'rgba(3, 7, 5, 0.84)');
      mask.addColorStop(0.6, 'rgba(3, 7, 5, 0.48)');
      mask.addColorStop(1, 'rgba(3, 7, 5, 0)');
      ctx.fillStyle = mask;
      ctx.beginPath();
      ctx.arc(cx, cy, 155, 0, Math.PI * 2);
      ctx.fill();

      const drawW = 248;
      const drawH = (kaliImg.naturalHeight / kaliImg.naturalWidth) * drawW;
      ctx.save();
      ctx.shadowColor = 'rgba(255, 255, 255, 0.45)';
      ctx.shadowBlur = 12;
      ctx.drawImage(kaliImg, cx - drawW * 0.5, cy - drawH * 0.5, drawW, drawH);
      ctx.restore();
    }

    texture.needsUpdate = true;
  });

  return texture;
}

function useAnalystLogTexture() {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 360;
    c.height = 512;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, texture: t };
  }, []);

  useFrame(({ clock }) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const t = clock.getElapsedTime();

    ctx.fillStyle = '#07090b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#111316';
    ctx.fillRect(0, 0, canvas.width, 32);
    ctx.fillStyle = '#dec89f';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('SURICATA EVE // VOLATILITY 3', 14, 21);

    const rows = [
      { k: 'ALERT', v: 'ET SCAN Nmap SYN [T1046]', c: '#f87171' },
      { k: 'WAZUH', v: 'rule:5710 sshd brute -> drop', c: '#dec89f' },
      { k: 'PCAP ', v: '10.0.4.21:443 TLS1.3 JA3 ok', c: '#38bdf8' },
      { k: 'VOL3 ', v: 'windows.pstree pid:4812 clean', c: '#4ade80' },
      { k: 'AUDIT', v: 'hyprland-sec tty2 verified', c: '#b98a3d' },
      { k: 'DNS  ', v: 'sinkhole NXDOMAIN 0 beacons', c: '#38bdf8' },
      { k: 'HASH ', v: 'sha256 triage 100% matched', c: '#4ade80' },
      { k: 'RULE ', v: 'sigma_proc_creation_susp 0', c: '#dec89f' },
    ];

    ctx.font = '12px monospace';
    rows.forEach((row, i) => {
      const y = 64 + i * 50;
      const shift = Math.sin(t * 2.2 + i) * 0.5 + 0.5;
      ctx.fillStyle = `rgba(255,255,255,${0.025 + shift * 0.025})`;
      ctx.fillRect(14, y - 16, canvas.width - 28, 34);
      ctx.fillStyle = row.c;
      ctx.fillText(`[${row.k}]`, 22, y + 5);
      ctx.fillStyle = '#e5ded2';
      ctx.fillText(row.v, 86, y + 5);
    });

    const scanY = 42 + ((t * 55) % (canvas.height - 52));
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.fillRect(10, scanY, canvas.width - 20, 2);

    texture.needsUpdate = true;
  });

  return texture;
}

const FIBER_BUS_SPECS = [
  // 1. Server Rack -> Sub-Desk Patch Hub (TX Primary)
  {
    pts: [
      [-1.58, 0.92, -0.45],
      [-1.32, 0.54, -0.45],
      [-0.85, 0.42, -0.44],
      [-0.25, 0.42, -0.44],
    ],
    color: '#38bdf8',
    speed: 0.72,
    dir: 1,
  },
  // 2. Sub-Desk Patch Hub -> Workstation PC CPU (Uplink Trunk)
  {
    pts: [
      [-0.25, 0.42, -0.44],
      [0.32, 0.42, -0.42],
      [0.72, 0.56, -0.28],
      [0.86, 0.74, -0.18],
    ],
    color: '#38bdf8',
    speed: 0.85,
    dir: 1,
  },
  // 3. Server Rack -> Auxiliary Telemetry Display (Log Stream)
  {
    pts: [
      [-1.58, 1.12, -0.48],
      [-1.38, 1.16, -0.34],
      [-1.16, 1.16, -0.2],
      [-1.08, 1.02, -0.14],
    ],
    color: '#4ade80',
    speed: 0.64,
    dir: 1,
  },
  // 4. Workstation CPU -> Main Kali DisplayPort Bus
  {
    pts: [
      [0.74, 0.92, -0.22],
      [0.42, 0.94, -0.34],
      [0.08, 0.98, -0.32],
      [-0.18, 1.06, -0.26],
    ],
    color: '#dec89f',
    speed: 0.92,
    dir: 1,
  },
  // 5. Return Telemetry ACK Bus: Main Display -> Server Backplane
  {
    pts: [
      [-0.18, 1.02, -0.34],
      [-0.78, 1.38, -0.62],
      [-1.35, 1.32, -0.64],
      [-1.72, 1.18, -0.58],
    ],
    color: '#dec89f',
    speed: 0.58,
    dir: 1,
  },
  // 6. Server Switch -> CPU Dedicated Encrypted Tunnel
  {
    pts: [
      [-1.58, 1.24, -0.56],
      [-0.95, 1.56, -0.72],
      [0.12, 1.54, -0.68],
      [0.82, 1.22, -0.22],
    ],
    color: '#38bdf8',
    speed: 0.52,
    dir: 1,
  },
  // 7. Rear Fiber Patch Spine into Dark Space
  {
    pts: [
      [-1.88, 0.58, -0.82],
      [-0.9, 0.58, -1.15],
      [0.45, 0.58, -1.12],
      [1.25, 0.85, -0.65],
    ],
    color: '#4ade80',
    speed: 0.44,
    dir: 1,
  },
];

const CyberLandChapter3D: React.FC<{
  theme: 'light' | 'dark';
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  cyberFocusKey: CyberFocusKey;
  onSelectCyberFocus: (key: CyberFocusKey, label?: string) => void;
}> = ({ theme, scrollRef, pointerRef, cyberFocusKey, onSelectCyberFocus }) => {
  const rootRef = useRef<THREE.Group>(null);
  const groupRef = useRef<THREE.Group>(null);
  const fanRefs = useRef<Array<THREE.Mesh | null>>([]);
  const fiberMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const nodeOrbRefs = useRef<Array<THREE.Mesh | null>>([]);

  const kaliCmatrixTex = useCmatrixKaliTexture();
  const logScreenTex = useAnalystLogTexture();
  const isDark = theme === 'dark';

  const fiberGeos = useMemo(() => {
    return FIBER_BUS_SPECS.map((spec) => {
      const vecs = spec.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vecs), 44, 0.0068, 8, false);
    });
  }, []);

  useFrame(({ clock, size }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollRef.current;
    const aspect = size.width / Math.max(1, size.height);
    const portraitMix = THREE.MathUtils.clamp((1.05 - aspect) / 0.5, 0, 1);
    const w = chapterWeight(p, 0.35, 0.88, 1.38, 1.9);
    const exitToSpace = THREE.MathUtils.smoothstep(p, 1.38, 1.9);

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const enterLift = THREE.MathUtils.lerp(-1.15, 0.06, THREE.MathUtils.smoothstep(p, 0.35, 0.88));
      const portraitLiftY = THREE.MathUtils.lerp(0, 0.52, portraitMix);
      rootRef.current.position.set(0, enterLift + portraitLiftY + exitToSpace * 2.15, -exitToSpace * 2.6);
      const sc = THREE.MathUtils.lerp(0.72, 1.0, w) * THREE.MathUtils.lerp(1, 0.78, portraitMix) * (1 - exitToSpace * 0.32);
      rootRef.current.scale.set(sc, sc, sc);
    }

    if (groupRef.current) {
      groupRef.current.rotation.y = cyberFocusKey
        ? THREE.MathUtils.lerp(groupRef.current.rotation.y, 0, 0.08)
        : Math.sin(t * 0.2) * 0.055 + pointerRef.current.x * 0.065 + exitToSpace * 0.55;
    }

    fanRefs.current.forEach((fan) => {
      if (fan) fan.rotation.z -= dt * 7.5;
    });

    fiberMatsRef.current.forEach((mat) => {
      if (mat) {
        mat.uniforms.uTime.value = t;
        mat.uniforms.uHighlight.value = THREE.MathUtils.lerp(
          mat.uniforms.uHighlight.value,
          cyberFocusKey === 'logs' ? 1.55 : 1.0 + exitToSpace * 0.75,
          0.08
        );
      }
    });

    nodeOrbRefs.current.forEach((orb, idx) => {
      if (orb) {
        const s = 0.85 + 0.3 * Math.sin(t * 3.5 + idx * 1.1);
        orb.scale.setScalar(s);
      }
    });
  });

  const pick = (key: Exclude<CyberFocusKey, null>, label: string) => {
    soundEngine.playClick();
    onSelectCyberFocus(cyberFocusKey === key ? null : key, label);
  };

  return (
    <group ref={rootRef}>
      <ambientLight intensity={isDark ? 1.18 : 1.25} />
      <directionalLight position={[5, 9, 6]} intensity={1.95} color="#fff7eb" />
      <pointLight position={[-2.4, 3.2, 2.8]} intensity={2.4} color={GOLD_LIGHT} distance={14} />
      <pointLight position={[2.2, 2.0, 1.8]} intensity={2.1} color={CYBER_ACCENT} distance={12} />
      <pointLight position={[0.15, 0.92, 1.45]} intensity={1.45} color="#e7d3b0" distance={5.2} />

      <Float speed={0.95} rotationIntensity={0.018} floatIntensity={0.12}>
        <group ref={groupRef} position={[0, -0.35, 0]}>
          {/* Architectural Cantilevered Carbon & Titanium Workstation */}
          <group position={[0.14, 0.16, -0.04]}>
            {/* Sculpted Multi-Tier Carbon Desk Slab */}
            <mesh position={[0, 0.72, 0]}>
              <boxGeometry args={[2.62, 0.042, 1.08]} />
              <meshPhysicalMaterial color="#211e1b" roughness={0.24} metalness={0.72} clearcoat={0.72} />
            </mesh>
            {/* Precision Champagne-Gold Front & Side Bevel Trim */}
            <mesh position={[0, 0.722, 0.544]}>
              <boxGeometry args={[2.62, 0.012, 0.01]} />
              <meshBasicMaterial color={GOLD_LIGHT} />
            </mesh>
            {/* Under-Slab Soft Telemetry Glow Strip */}
            <mesh position={[0, 0.696, 0.34]}>
              <boxGeometry args={[2.32, 0.005, 0.012]} />
              <meshBasicMaterial color={CYBER_ACCENT} transparent opacity={0.55} />
            </mesh>
            {/* Acoustic Textured Desk Mat */}
            <mesh position={[-0.22, 0.744, 0.22]}>
              <boxGeometry args={[1.18, 0.006, 0.44]} />
              <meshStandardMaterial color="#131317" roughness={0.78} metalness={0.18} />
            </mesh>

            {/* Cantilevered Aluminum Underframe Cradle & Cable Spine (No stick legs) */}
            <mesh position={[0, 0.675, -0.18]}>
              <boxGeometry args={[2.22, 0.045, 0.54]} />
              <meshStandardMaterial color="#2a2521" metalness={0.84} roughness={0.25} />
            </mesh>
            {[-0.88, 0.88].map((px, pi) => (
              <group key={pi} position={[px, 0.62, -0.12]}>
                <mesh>
                  <cylinderGeometry args={[0.16, 0.22, 0.055, 6]} />
                  <meshStandardMaterial color="#2e2924" metalness={0.86} roughness={0.22} />
                </mesh>
                <mesh position={[0, -0.032, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.08, 0.145, 24]} />
                  <meshBasicMaterial
                    color={pi === 0 ? GOLD_LIGHT : CYBER_ACCENT}
                    transparent
                    opacity={0.58}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              </group>
            ))}

            {/* Articulated Rear Dual-Monitor Steel Gimbal Arm */}
            <mesh position={[-0.45, 0.94, -0.44]}>
              <cylinderGeometry args={[0.028, 0.036, 0.46, 12]} />
              <meshStandardMaterial color="#38312c" metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[-0.64, 1.14, -0.36]} rotation={[0.18, 0.45, 0]}>
              <boxGeometry args={[1.05, 0.034, 0.04]} />
              <meshStandardMaterial color="#2f2925" metalness={0.84} roughness={0.22} />
            </mesh>

            {/* Left & Right Minimalist Reference Studio Speakers */}
            {[
              [-1.08, 0.85, -0.38, 0.24],
              [0.54, 0.85, -0.38, -0.24],
            ].map(([sx, sy, sz, sRot], si) => (
              <group key={si} position={[sx, sy, sz]} rotation={[0, sRot, 0]}>
                <mesh>
                  <boxGeometry args={[0.14, 0.22, 0.16]} />
                  <meshPhysicalMaterial color="#221e1b" roughness={0.28} metalness={0.56} />
                </mesh>
                <mesh position={[0, -0.03, 0.082]}>
                  <torusGeometry args={[0.042, 0.006, 8, 24]} />
                  <meshBasicMaterial color={GOLD_LIGHT} />
                </mesh>
                <mesh position={[0, 0.055, 0.082]}>
                  <sphereGeometry args={[0.018, 12, 12]} />
                  <meshBasicMaterial color={CYBER_ACCENT} />
                </mesh>
              </group>
            ))}

            {/* Primary Ultrawide Display: Full-Screen Cmatrix + Official Cutout White Kali Dragon */}
            <group
              position={[-0.18, 1.24, -0.22]}
              onClick={() => pick('desk', 'Kali Linux Wayland Workspace — Cmatrix Kernel Shell')}
            >
              <mesh position={[0, -0.34, -0.14]}>
                <boxGeometry args={[0.16, 0.26, 0.06]} />
                <meshStandardMaterial color="#26211e" metalness={0.84} roughness={0.2} />
              </mesh>
              <mesh>
                <boxGeometry args={[1.66, 0.94, 0.036]} />
                <meshPhysicalMaterial color="#0c0c0e" roughness={0.2} metalness={0.78} clearcoat={0.4} />
              </mesh>
              <mesh position={[0, 0, -0.024]}>
                <boxGeometry args={[1.38, 0.62, 0.01]} />
                <meshBasicMaterial color="#0d2c28" transparent opacity={0.35} />
              </mesh>
              <mesh position={[0, 0, 0.022]}>
                <planeGeometry args={[1.58, 0.87]} />
                <meshBasicMaterial map={kaliCmatrixTex} />
              </mesh>
            </group>

            {/* Auxiliary Vertical Telemetry Display */}
            <group
              position={[-1.12, 1.15, -0.08]}
              rotation={[0, 0.38, 0]}
              onClick={() => pick('logs', 'Fiber Telemetry Bus & Suricata EVE Pipeline')}
            >
              <mesh>
                <boxGeometry args={[0.5, 0.78, 0.032]} />
                <meshStandardMaterial color="#0d0c0c" roughness={0.24} metalness={0.72} />
              </mesh>
              <mesh position={[0, 0, 0.02]}>
                <planeGeometry args={[0.45, 0.71]} />
                <meshBasicMaterial map={logScreenTex} />
              </mesh>
            </group>

            {/* Tempered-Glass Desktop PC CPU Tower (GPU + Cooling Fans + RAM Bars) */}
            <group
              position={[0.92, 1.06, -0.04]}
              rotation={[0, -0.26, 0]}
              onClick={() => pick('cpu', 'Workstation PC Tower: Dual-Boot Kali & Hardware Acceleration')}
            >
              {/* Main anodized chassis */}
              <mesh>
                <boxGeometry args={[0.42, 0.62, 0.54]} />
                <meshPhysicalMaterial color="#111012" roughness={0.26} metalness={0.72} clearcoat={0.5} />
              </mesh>
              {/* Smoked Glass Window Side Panel */}
              <mesh position={[-0.214, 0.01, 0]}>
                <boxGeometry args={[0.01, 0.52, 0.44]} />
                <meshPhysicalMaterial
                  color="#0a0c10"
                  metalness={0.35}
                  roughness={0.08}
                  clearcoat={1}
                  transparent
                  opacity={0.55}
                />
              </mesh>
              {/* Illuminated Interior GPU Backplate */}
              <mesh position={[-0.08, -0.08, 0.02]}>
                <boxGeometry args={[0.2, 0.05, 0.34]} />
                <meshStandardMaterial color="#1e242b" emissive={CYBER_ACCENT} emissiveIntensity={0.45} />
              </mesh>
              <mesh position={[-0.182, -0.06, 0.02]}>
                <boxGeometry args={[0.01, 0.014, 0.28]} />
                <meshBasicMaterial color={CYBER_ACCENT} />
              </mesh>
              {/* Glowing Dual Memory Channels */}
              {[0.02, 0.05].map((mz, mi) => (
                <mesh key={mi} position={[-0.09, 0.1, mz]}>
                  <boxGeometry args={[0.08, 0.14, 0.012]} />
                  <meshBasicMaterial color={GOLD_LIGHT} />
                </mesh>
              ))}
              {/* Spinning Internal Cooling Fans */}
              {[-0.14, 0.14].map((fz, fi) => (
                <mesh
                  key={fi}
                  position={[-0.175, 0.15, fz]}
                  rotation={[0, Math.PI / 2, 0]}
                  ref={(el) => {
                    fanRefs.current[fi] = el;
                  }}
                >
                  <torusGeometry args={[0.065, 0.012, 8, 6]} />
                  <meshBasicMaterial color={fi === 0 ? CYBER_ACCENT : GOLD_LIGHT} />
                </mesh>
              ))}
              {/* Front Mesh Vertical Telemetry Strip */}
              <mesh position={[0.08, 0.02, 0.275]}>
                <boxGeometry args={[0.014, 0.46, 0.01]} />
                <meshBasicMaterial color={CYBER_ACCENT} />
              </mesh>
            </group>

            {/* Sleek Low-Profile Keyboard & Mouse */}
            <mesh position={[-0.18, 0.76, 0.24]} rotation={[0.03, 0, 0]}>
              <boxGeometry args={[0.66, 0.024, 0.21]} />
              <meshStandardMaterial color="#161414" roughness={0.38} metalness={0.45} />
            </mesh>
            <mesh position={[-0.18, 0.752, 0.24]} rotation={[0.03, 0, 0]}>
              <boxGeometry args={[0.67, 0.008, 0.218]} />
              <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.28} />
            </mesh>
            <mesh position={[0.3, 0.76, 0.25]}>
              <boxGeometry args={[0.09, 0.03, 0.14]} />
              <meshStandardMaterial color="#1b1817" roughness={0.28} metalness={0.5} />
            </mesh>
          </group>

          {/* Enterprise Homelab Server Rack & Fiber Switch */}
          <group
            position={[-1.88, 0.7, -0.58]}
            rotation={[0, 0.36, 0]}
            onClick={() => pick('server', 'Enterprise Lab Server Rack: Wazuh / Suricata / Packet Capture')}
          >
            <mesh>
              <boxGeometry args={[0.6, 1.24, 0.56]} />
              <meshPhysicalMaterial color="#111011" roughness={0.28} metalness={0.68} clearcoat={0.45} />
            </mesh>
            {/* Top L2 Optical Switch Bar */}
            <mesh position={[0, 0.48, 0.286]}>
              <boxGeometry args={[0.52, 0.09, 0.02]} />
              <meshStandardMaterial color="#1e1b18" metalness={0.7} />
            </mesh>
            {[-0.18, -0.1, -0.02, 0.06, 0.14].map((px, pi) => (
              <mesh key={pi} position={[px, 0.48, 0.3]}>
                <sphereGeometry args={[0.012, 8, 8]} />
                <meshBasicMaterial color={pi % 2 === 0 ? CYBER_ACCENT : '#4ade80'} />
              </mesh>
            ))}
            {/* 4 Hot-Swap Blade Units */}
            {[0.24, 0.04, -0.16, -0.36].map((y, i) => (
              <group key={i} position={[0, y, 0.285]}>
                <mesh>
                  <boxGeometry args={[0.5, 0.12, 0.018]} />
                  <meshStandardMaterial color="#1a1715" metalness={0.55} />
                </mesh>
                <mesh position={[-0.18, 0, 0.014]}>
                  <sphereGeometry args={[0.015, 8, 8]} />
                  <meshBasicMaterial color={i % 2 === 0 ? '#4ade80' : GOLD_LIGHT} />
                </mesh>
                <mesh position={[0.14, 0, 0.012]}>
                  <boxGeometry args={[0.18, 0.016, 0.006]} />
                  <meshBasicMaterial color={i === 1 ? CYBER_ACCENT : GOLD} />
                </mesh>
              </group>
            ))}
          </group>

          {/* Sub-Desk Optical Distribution Patch Node */}
          <mesh
            position={[-0.25, 0.42, -0.44]}
            onClick={() => pick('logs', 'Fiber Telemetry Bus & Suricata EVE Pipeline')}
          >
            <boxGeometry args={[0.24, 0.06, 0.14]} />
            <meshStandardMaterial color="#1a181a" emissive={CYBER_ACCENT} emissiveIntensity={0.4} metalness={0.8} />
          </mesh>

          {/* 7 Detailed GLSL Animated Fiber-Optic Network Conduits (Server <-> Patch <-> CPU <-> Displays) */}
          {fiberGeos.map((geo, i) => (
            <mesh key={i} geometry={geo}>
              <shaderMaterial
                ref={(el) => {
                  fiberMatsRef.current[i] = el;
                }}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                uniforms={{
                  uTime: { value: 0 },
                  uColor: { value: new THREE.Color(FIBER_BUS_SPECS[i].color) },
                  uSpeed: { value: FIBER_BUS_SPECS[i].speed },
                  uPhase: { value: i * 0.29 },
                  uHighlight: { value: 1.0 },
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
                  uniform vec3 uColor;
                  uniform float uSpeed;
                  uniform float uPhase;
                  uniform float uHighlight;
                  varying vec2 vUv;
                  void main() {
                    float travel1 = fract(vUv.x * 1.4 - uTime * uSpeed + uPhase);
                    float travel2 = fract(vUv.x * 1.4 - uTime * uSpeed + uPhase + 0.5);
                    float p1 = exp(-pow(abs(travel1 - 0.5) * 14.0, 2.0));
                    float p2 = exp(-pow(abs(travel2 - 0.5) * 14.0, 2.0)) * 0.65;
                    float tail = smoothstep(0.55, 0.35, travel1) * smoothstep(0.18, 0.5, travel1) * 0.35;
                    float energy = 0.16 + (p1 + p2 + tail) * 0.95 * uHighlight;
                    vec3 col = mix(uColor, vec3(1.0, 0.98, 0.94), p1 * 0.55);
                    gl_FragColor = vec4(col * 1.15, clamp(energy, 0.0, 1.0));
                  }
                `}
              />
            </mesh>
          ))}

          {/* Fiber Port Optical Junction Orbs */}
          {[
            [-1.58, 0.92, -0.45],
            [-0.25, 0.45, -0.44],
            [0.86, 0.74, -0.18],
            [-0.18, 1.06, -0.26],
          ].map(([jx, jy, jz], idx) => (
            <mesh
              key={idx}
              position={[jx, jy, jz]}
              ref={(el) => {
                nodeOrbRefs.current[idx] = el;
              }}
            >
              <sphereGeometry args={[0.026, 10, 10]} />
              <meshBasicMaterial color={idx % 2 === 0 ? CYBER_ACCENT : GOLD_LIGHT} />
            </mesh>
          ))}
        </group>
      </Float>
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
  const planetMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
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

  useFrame(({ clock, size }) => {
    const t = clock.getElapsedTime();
    const p = scrollRef.current;
    const aspect = size.width / Math.max(1, size.height);
    const portraitMix = THREE.MathUtils.clamp((1.05 - aspect) / 0.5, 0, 1);
    const w = chapterWeight(p, 1.38, 1.9, 2.32, 2.86);
    const exitToLabs = THREE.MathUtils.smoothstep(p, 2.32, 2.86);

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const enterLift = (1 - THREE.MathUtils.smoothstep(p, 1.38, 1.9)) * -1.4;
      const sc = THREE.MathUtils.lerp(0.28, 0.84, w) * THREE.MathUtils.lerp(1, 0.7, portraitMix) * (1 - exitToLabs * 0.45);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(
        THREE.MathUtils.lerp(1.94, 0.0, portraitMix),
        THREE.MathUtils.lerp(0.1, 0.78, portraitMix) + enterLift,
        -exitToLabs * 2.4
      );
      rootRef.current.rotation.x = 0.44 + pointerRef.current.y * 0.14 - exitToLabs * 0.28;
      rootRef.current.rotation.y = pointerRef.current.x * 0.22 + exitToLabs * 0.75;
    }

    if (galaxyRef.current) galaxyRef.current.rotation.y = t * 0.05 + exitToLabs * 1.1;
    if (asteroidRef.current) asteroidRef.current.rotation.y = -t * 0.08;
    if (sunRef.current) sunRef.current.scale.setScalar(1 + Math.sin(t * 1.8) * 0.045);
    if (sunMatRef.current) sunMatRef.current.uniforms.uTime.value = t;
    planetMatsRef.current.forEach((mat) => {
      if (mat) mat.uniforms.uTime.value = t;
    });

    pivotsRef.current.forEach((pivot, idx) => {
      if (!pivot) return;
      const spec = DOMAIN_PLANETS[idx];
      pivot.rotation.y = t * spec.speed * 0.45 + idx * 1.3 + exitToLabs * 1.4;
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

      {/* 5 Blender-Grade Procedural Shader Security Domain Planets + Atmospheric Scattering + Multi-Band Rings */}
      {DOMAIN_PLANETS.map((pl, idx) => {
        const active = focusedDomainIdx === idx;
        return (
          <group key={idx}>
            <mesh rotation={[Math.PI / 2 + pl.zTilt, 0, 0]}>
              <torusGeometry args={[pl.orbit, active ? 0.016 : 0.0055, 8, 96]} />
              <meshBasicMaterial color={active ? pl.color : GOLD_LIGHT} transparent opacity={active ? 0.85 : 0.22} />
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
                {/* Detailed Procedural Planetary Surface Shader */}
                <mesh scale={active ? 1.32 : 1}>
                  <sphereGeometry args={[pl.size, 40, 40]} />
                  <shaderMaterial
                    ref={(el) => {
                      planetMatsRef.current[idx] = el;
                    }}
                    uniforms={{
                      uTime: { value: 0 },
                      uColor: { value: new THREE.Color(pl.color) },
                      uPlanetIdx: { value: idx },
                      uActive: { value: active ? 1.0 : 0.0 },
                    }}
                    vertexShader={`
                      varying vec3 vObjPos;
                      varying vec3 vNormal;
                      varying vec3 vView;
                      varying vec3 vWorldPos;
                      void main() {
                        vObjPos = normalize(position);
                        vec4 wp = modelMatrix * vec4(position, 1.0);
                        vWorldPos = wp.xyz;
                        vec4 mv = viewMatrix * wp;
                        vView = -mv.xyz;
                        vNormal = normalize(normalMatrix * normal);
                        gl_Position = projectionMatrix * mv;
                      }
                    `}
                    fragmentShader={`
                      uniform float uTime;
                      uniform vec3 uColor;
                      uniform float uPlanetIdx;
                      uniform float uActive;
                      varying vec3 vObjPos;
                      varying vec3 vNormal;
                      varying vec3 vView;
                      varying vec3 vWorldPos;

                      float hash(vec3 p) {
                        p = fract(p * 0.3183099 + 0.1);
                        p *= 17.0;
                        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
                      }

                      float noise3(vec3 x) {
                        vec3 i = floor(x);
                        vec3 f = fract(x);
                        f = f * f * (3.0 - 2.0 * f);
                        return mix(
                          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
                          f.z
                        );
                      }

                      void main() {
                        vec3 N = normalize(vNormal);
                        vec3 V = normalize(vView);
                        // Sun direction points radially inward from planet center toward origin (approx world space)
                        vec3 L = normalize(vec3(-0.7, 0.45, 0.55));
                        float diff = max(dot(N, L), 0.08);
                        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

                        float spin = uTime * (0.28 + uPlanetIdx * 0.05);
                        vec3 p = vec3(
                          vObjPos.x * cos(spin) - vObjPos.z * sin(spin),
                          vObjPos.y,
                          vObjPos.x * sin(spin) + vObjPos.z * cos(spin)
                        );

                        float n1 = noise3(p * 4.2);
                        float n2 = noise3(p * 9.5 + n1 * 1.4);
                        float bands = 0.5 + 0.5 * sin(p.y * (10.0 + uPlanetIdx * 3.0) + n1 * 2.8);

                        vec3 deepCol = uColor * 0.24;
                        vec3 midCol = uColor * 0.85;
                        vec3 highlightCol = mix(uColor, vec3(1.0, 0.96, 0.88), 0.48);

                        float pattern = mix(bands, n2, uPlanetIdx == 4.0 ? 0.72 : 0.42);
                        vec3 surf = mix(deepCol, midCol, smoothstep(0.25, 0.75, pattern));
                        surf = mix(surf, highlightCol, smoothstep(0.68, 0.94, n2));

                        // Tectonic magma/aurora fissures on SOC & AppSec worlds
                        float vein = smoothstep(0.06, 0.0, abs(n1 - n2));
                        surf += uColor * vein * (0.45 + uActive * 0.65);

                        // Ocean specular sheen on banded & biosphere worlds
                        vec3 H = normalize(L + V);
                        float spec = pow(max(dot(N, H), 0.0), 42.0) * 0.45;

                        vec3 lit = surf * (0.22 + diff * 1.15) + highlightCol * spec;
                        lit += mix(uColor, vec3(0.95, 0.98, 1.0), 0.35) * fresnel * (0.72 + uActive * 0.55);

                        gl_FragColor = vec4(lit, 1.0);
                      }
                    `}
                  />
                </mesh>

                {/* Atmospheric Limb Scattering Shell */}
                <mesh scale={active ? 1.44 : 1.12}>
                  <sphereGeometry args={[pl.size, 24, 24]} />
                  <shaderMaterial
                    transparent
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                    side={THREE.BackSide}
                    uniforms={{
                      uColor: { value: new THREE.Color(pl.color) },
                      uActive: { value: active ? 1.0 : 0.45 },
                    }}
                    vertexShader={`
                      varying vec3 vNormal;
                      varying vec3 vView;
                      void main() {
                        vec4 mv = modelViewMatrix * vec4(position, 1.0);
                        vView = -mv.xyz;
                        vNormal = normalize(normalMatrix * normal);
                        gl_Position = projectionMatrix * mv;
                      }
                    `}
                    fragmentShader={`
                      uniform vec3 uColor;
                      uniform float uActive;
                      varying vec3 vNormal;
                      varying vec3 vView;
                      void main() {
                        float rim = pow(clamp(dot(normalize(vNormal), normalize(vView)) * -1.0 + 0.45, 0.0, 1.0), 2.5);
                        gl_FragColor = vec4(uColor * 1.35, rim * (0.24 + uActive * 0.25));
                      }
                    `}
                  />
                </mesh>

                {/* Concentric Multi-Band Cassini Ring System & Moons */}
                {pl.ring && (
                  <>
                    <mesh rotation={[Math.PI / 2.6, 0.2, 0]}>
                      <ringGeometry args={[pl.size * 1.38, pl.size * 2.38, 64]} />
                      <shaderMaterial
                        transparent
                        depthWrite={false}
                        side={THREE.DoubleSide}
                        uniforms={{
                          uInner: { value: pl.size * 1.38 },
                          uOuter: { value: pl.size * 2.38 },
                          uColor: { value: new THREE.Color(pl.color) },
                        }}
                        vertexShader={`
                          varying vec3 vLocal;
                          void main() {
                            vLocal = position;
                            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                          }
                        `}
                        fragmentShader={`
                          uniform float uInner;
                          uniform float uOuter;
                          uniform vec3 uColor;
                          varying vec3 vLocal;
                          void main() {
                            float r = length(vLocal.xy);
                            float t = clamp((r - uInner) / max(0.001, uOuter - uInner), 0.0, 1.0);
                            float cassini = 1.0 - smoothstep(0.56, 0.62, t) * smoothstep(0.7, 0.64, t);
                            float bands = 0.55 + 0.45 * sin(t * 36.0) * cos(t * 14.0);
                            float edge = smoothstep(0.0, 0.14, t) * smoothstep(1.0, 0.82, t);
                            vec3 col = mix(vec3(0.87, 0.78, 0.62), uColor, 0.45 + 0.35 * sin(t * 12.0));
                            gl_FragColor = vec4(col, bands * cassini * edge * 0.68);
                          }
                        `}
                      />
                    </mesh>
                    <group
                      ref={(el) => {
                        moonPivotsRef.current[idx] = el;
                      }}
                    >
                      <mesh position={[pl.size * 2.55, 0.06, 0]}>
                        <sphereGeometry args={[0.044, 16, 16]} />
                        <meshStandardMaterial color="#f4efe8" emissive={GOLD_LIGHT} emissiveIntensity={0.65} roughness={0.6} />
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
      [-1.36, 1.06, 0.34],
      [1.34, 1.0, 0.28],
      [-1.34, -1.04, 0.38],
      [1.36, -1.04, 0.3],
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

  useFrame(({ clock, size }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollRef.current;
    const aspect = size.width / Math.max(1, size.height);
    const portraitMix = THREE.MathUtils.clamp((1.05 - aspect) / 0.5, 0, 1);
    const w = chapterWeight(p, 2.28, 2.86, 3.35, 3.86);

    const nextShow = w > 0.55;
    if (nextShow !== showCardsRef.current) {
      showCardsRef.current = nextShow;
      setShowCards(nextShow);
    }

    if (rootRef.current) {
      rootRef.current.visible = w > 0.008;
      const sc = THREE.MathUtils.lerp(0.32, 0.98, w) * THREE.MathUtils.lerp(1, 0.74, portraitMix);
      rootRef.current.scale.setScalar(sc);
      const enterZ = (1 - THREE.MathUtils.smoothstep(p, 2.28, 2.86)) * -1.45;
      const exitZ = THREE.MathUtils.smoothstep(p, 3.35, 3.86) * -1.35;
      rootRef.current.position.set(
        THREE.MathUtils.lerp(2.02, 0.0, portraitMix),
        THREE.MathUtils.lerp(0.02, 0.76, portraitMix),
        enterZ + exitZ
      );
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

      {/* 4 Clickable Frameless Floating Project Nodes */}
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
          <mesh position={[0, 0.26, 0.01]}>
            <boxGeometry args={[0.96, 0.012, 0.01]} />
            <meshBasicMaterial color={idx % 2 === 0 ? GOLD_LIGHT : CYBER_ACCENT} transparent opacity={0.82} />
          </mesh>
          {showCards && (
            <Html position={[0, 0, 0.03]} center distanceFactor={9.2}>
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
  const fluidDeckMatRef = useRef<THREE.ShaderMaterial>(null);
  const gridMatRef = useRef<THREE.ShaderMaterial>(null);
  const wireOceanMatRef = useRef<THREE.ShaderMaterial>(null);
  const eclipseMatRef = useRef<THREE.ShaderMaterial>(null);
  const eclipseRingRef = useRef<THREE.Mesh>(null);
  const ribRefs = useRef<Array<THREE.Mesh | null>>([]);
  const archRefs = useRef<Array<THREE.Group | null>>([]);
  const archMatsRef = useRef<Array<Array<{ mat: THREE.Material; baseOpacity: number }>>>([]);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const travelRef = useRef(0);
  const speedRef = useRef(1.85);

  const gridGeo = useMemo(() => {
    const colsX = 32;
    const colsZ = 48;
    const pos = new Float32Array(colsX * colsZ * 3);
    let ptr = 0;
    for (let x = 0; x < colsX; x++) {
      for (let z = 0; z < colsZ; z++) {
        pos[ptr++] = (x / (colsX - 1) - 0.5) * 28.0;
        pos[ptr++] = -0.86;
        pos[ptr++] = -34.0 + (z / (colsZ - 1)) * 42.0;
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

  const ribCount = 34;
  const archCount = 15;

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

  useFrame(({ clock, size }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollRef.current;
    const aspect = size.width / Math.max(1, size.height);
    const portraitMix = THREE.MathUtils.clamp((1.05 - aspect) / 0.5, 0, 1);
    const w = THREE.MathUtils.smoothstep(p, 4.5, 4.92);

    const targetSpeed =
      robotGait === 'Run' ? 4.85 : robotGait === 'Walk' ? 1.85 : robotGait === 'Jump' ? 1.05 : 0;
    speedRef.current = THREE.MathUtils.lerp(speedRef.current, targetSpeed, 0.11);

    if (w > 0.02) {
      travelRef.current += dt * speedRef.current;
    }

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.58, 1.0, w) * THREE.MathUtils.lerp(1, 0.8, portraitMix);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(
        THREE.MathUtils.lerp(1.68, 0.0, portraitMix),
        THREE.MathUtils.lerp(-0.18, 1.32, portraitMix),
        0
      );
    }

    // Full-world look-around gaze sweep exclusively in Observatory realm
    if (walkerWorldRef.current) {
      walkerWorldRef.current.rotation.y = THREE.MathUtils.lerp(
        walkerWorldRef.current.rotation.y,
        -0.22 + pointerRef.current.x * 0.24,
        0.08
      );
      walkerWorldRef.current.rotation.x = THREE.MathUtils.lerp(
        walkerWorldRef.current.rotation.x,
        0.02 + pointerRef.current.y * 0.1,
        0.08
      );
    }

    if (fluidDeckMatRef.current) {
      fluidDeckMatRef.current.uniforms.uTime.value = t;
      fluidDeckMatRef.current.uniforms.uTravel.value = travelRef.current;
      fluidDeckMatRef.current.uniforms.uMouse.value.set(pointerRef.current.x, pointerRef.current.y);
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

    // 34 walkway pulse ribs continuously scrolling from horizon (-36) behind camera (+9)
    const ribSpan = 45.0;
    const ribMin = -36.0;
    ribRefs.current.forEach((rib, idx) => {
      if (!rib) return;
      const baseZ = (idx / ribCount) * ribSpan;
      const wrappedZ = ((((baseZ - travelRef.current) % ribSpan) + ribSpan) % ribSpan) + ribMin;
      rib.position.z = wrappedZ;
      const farFade = THREE.MathUtils.smoothstep(wrappedZ, -36.0, -21.0);
      (rib.material as THREE.MeshBasicMaterial).opacity = farFade * 0.36;
    });

    // 15 architectural colonnade arches pre-existing from deep horizon abyss (-44) to behind the camera (+8.0)
    // Wrapping at +8.0 (behind camera.z = 6.25) ensures arches NEVER pop in front of Robo Spidey,
    // while progressive emissive & mist attenuation melts them smoothly into deep horizon darkness.
    const aSpan = 52.0;
    const zMin = -44.0;
    archRefs.current.forEach((arch, idx) => {
      if (!arch) return;
      const baseZ = (idx / archCount) * aSpan;
      const wrappedZ = ((((baseZ - travelRef.current) % aSpan) + aSpan) % aSpan) + zMin;
      arch.position.set(0, -0.84, wrappedZ);

      const mist = THREE.MathUtils.smoothstep(wrappedZ, -43.5, -13.5);
      const visAlpha = Math.pow(mist, 1.85);
      const glowFade = Math.pow(THREE.MathUtils.smoothstep(wrappedZ, -35.0, -9.5), 1.6);

      arch.visible = visAlpha > 0.008;
      const list = archMatsRef.current[idx];
      if (list) {
        for (let m = 0; m < list.length; m++) {
          const entry = list[m];
          const mat = entry.mat;
          const isAccent = m >= 3;
          mat.opacity = entry.baseOpacity * (isAccent ? visAlpha * glowFade : visAlpha);
          if ('emissiveIntensity' in mat && typeof (mat as THREE.MeshStandardMaterial).emissiveIntensity === 'number') {
            const stdMat = mat as THREE.MeshStandardMaterial;
            if (typeof stdMat.userData.baseEmissive !== 'number') {
              stdMat.userData.baseEmissive = stdMat.emissiveIntensity;
            }
            stdMat.emissiveIntensity = stdMat.userData.baseEmissive * glowFade;
          }
        }
      }
    });

    if (pulseRingRef.current) {
      const cycle = (travelRef.current * 0.95) % 1;
      const activeScale = speedRef.current > 0.1 ? 0.45 + cycle * 0.95 : 0.65;
      pulseRingRef.current.scale.setScalar(activeScale);
      (pulseRingRef.current.material as THREE.MeshBasicMaterial).opacity =
        speedRef.current > 0.1 ? (1 - cycle) * 0.38 : 0.14;
    }
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={1.15} />
      <directionalLight position={[4, 7, 5]} intensity={1.9} color="#fff7eb" />
      <pointLight position={[-2, 3, 3]} intensity={3.2} color={GOLD_LIGHT} />
      <pointLight position={[2, 2, -6]} intensity={2.4} color={CYBER_ACCENT} />

      <group ref={walkerWorldRef}>
        {/* Deep Horizon Eclipse Sun anchored behind -44m arch terminus */}
        <group position={[0, 3.35, -46]}>
          <mesh>
            <planeGeometry args={[18.0, 18.0]} />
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
                  float halo = exp(-max(0.0, r - 0.4) * 3.4) * 0.28;
                  float innerDark = smoothstep(0.35, 0.44, r);
                  vec3 col = mix(vec3(0.92, 0.62, 0.24), vec3(0.22, 0.74, 0.97), 0.5 + 0.5 * sin(ang + uTime * 0.4));
                  float alpha = (rim * 0.78 + halo) * innerDark * smoothstep(1.0, 0.52, r);
                  gl_FragColor = vec4(col * 1.05, alpha);
                }
              `}
            />
          </mesh>
          <mesh ref={eclipseRingRef}>
            <torusGeometry args={[4.4, 0.036, 12, 96]} />
            <meshBasicMaterial color={GOLD_LIGHT} transparent opacity={0.34} />
          </mesh>
        </group>

        {/* Continuous Undulating Fluid Cybernetic Obsidian Walkway beneath Robo Spidey */}
        <mesh position={[0, -0.84, -14]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.7, 56, 36, 112]} />
          <shaderMaterial
            ref={fluidDeckMatRef}
            transparent
            depthWrite={false}
            uniforms={{
              uTime: { value: 0 },
              uTravel: { value: 0 },
              uMouse: { value: new THREE.Vector2(0, 0) },
            }}
            vertexShader={`
              uniform float uTime;
              uniform float uTravel;
              uniform vec2 uMouse;
              varying float vWave;
              varying float vEdge;
              varying float vWorldZ;
              varying vec2 vUv;
              void main() {
                vUv = uv;
                vec3 pos = position;
                vec4 wp = modelMatrix * vec4(pos, 1.0);
                float wz = wp.z;
                vWorldZ = wz;

                float lateral = abs(pos.x) / 1.35;
                vEdge = lateral;
                float flow = wz + uTravel;
                float swell = sin(flow * 1.35 + pos.x * 2.4) * 0.042 + cos(flow * 0.65 - uTime * 1.1) * 0.024;
                float ripple = sin(length(vec2(pos.x * 0.8, wz) - uMouse * 1.5) * 4.2 - uTime * 3.0) * 0.018;
                float heightMod = (swell + ripple) * smoothstep(0.12, 0.95, lateral);
                pos.z += heightMod;
                vWave = swell + ripple;

                gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
              }
            `}
            fragmentShader={`
              uniform float uTravel;
              varying float vWave;
              varying float vEdge;
              varying float vWorldZ;
              varying vec2 vUv;
              void main() {
                float horizonFade = smoothstep(-39.0, -21.0, vWorldZ);
                float sideMask = smoothstep(1.0, 0.62, vEdge);

                float wzFlow = vWorldZ + uTravel;
                float veins = smoothstep(0.06, 0.0, abs(fract(wzFlow * 0.55) - 0.5));
                float microGrid = smoothstep(0.035, 0.0, abs(fract((vUv.x - 0.5) * 8.0) - 0.5));
                float crest = smoothstep(0.01, 0.06, vWave);

                vec3 obsidian = vec3(0.055, 0.045, 0.042);
                vec3 warmBronze = vec3(0.82, 0.64, 0.34);
                vec3 cyberCyan = vec3(0.22, 0.74, 0.97);

                vec3 col = mix(obsidian, warmBronze * 0.38, crest * 0.75);
                col += warmBronze * veins * 0.42;
                col += mix(warmBronze, cyberCyan, vEdge) * microGrid * 0.18;
                col += cyberCyan * smoothstep(0.58, 0.92, vEdge) * 0.28;

                float alpha = horizonFade * sideMask * 0.92;
                gl_FragColor = vec4(col, alpha);
              }
            `}
          />
        </mesh>

        {/* Seamless 58x58m Endless Scrolling Wireframe Terrain Sea (no visible edges) */}
        <mesh position={[0, -0.92, -13]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[58, 58, 76, 76]} />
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
                float corridor = smoothstep(1.22, 3.4, abs(pos.x));
                float ridge = sin(pos.x * 0.85) * cos(worldZ * 0.65) * 0.72 + sin(pos.x * 0.38 - worldZ * 0.35) * 0.44;
                pos.z += ridge * corridor;

                float planeZ = -pos.y - 13.0;
                float backFade = smoothstep(-39.0, -18.0, planeZ);
                float frontFade = smoothstep(13.0, 4.0, planeZ);
                float sideFade = smoothstep(26.0, 7.0, abs(pos.x));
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
                float span = 42.0;
                float zMin = -34.0;
                float wz = mod(pos.z - uTravel - zMin, span) + zMin;
                pos.z = wz;

                float pathMask = smoothstep(1.1, 3.0, abs(pos.x));
                float worldCoordZ = wz + uTravel;
                float dune = sin(pos.x * 0.85) * cos(worldCoordZ * 0.65) * 0.62 * pathMask;
                float d = length(vec2(pos.x, wz) - uMouse * 2.8);
                float ripple = exp(-d * 0.45) * 0.36;

                pos.y += dune + ripple;
                vHeight = dune + ripple;
                float backFade = smoothstep(-34.0, -17.0, wz);
                float frontFade = smoothstep(8.0, 2.5, wz);
                float sideFade = smoothstep(13.5, 4.0, abs(pos.x));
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

        {/* Continuous 48m Horizon-Faded Runway Guide Rails */}
        {[-1.12, 1.12].map((rx) => (
          <mesh key={rx} position={[rx, -0.81, -13]}>
            <boxGeometry args={[0.022, 0.012, 48.0]} />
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
                  float backFade = smoothstep(-36.0, -18.0, vWorldZ);
                  gl_FragColor = vec4(0.87, 0.78, 0.62, backFade * 0.42);
                }
              `}
            />
          </mesh>
        ))}

        {/* 34 Infinite-Scrolling Walkway Energy Ribs */}
        {Array.from({ length: ribCount }, (_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              ribRefs.current[i] = el;
            }}
            position={[0, -0.81, 0]}
          >
            <boxGeometry args={[2.1, 0.008, 0.036]} />
            <meshBasicMaterial color={i % 3 === 0 ? CYBER_ACCENT : GOLD} transparent opacity={0.34} />
          </mesh>
        ))}

        {/* 14 Constant-Scale Pre-Existing Arches Spanning Beyond the Camera (no popping near Robo Spidey) */}
        {Array.from({ length: archCount }, (_, i) => (
          <group
            key={i}
            ref={(el) => {
              archRefs.current[i] = el;
            }}
          >
            {[-2.55, 2.55].map((lx) => (
              <mesh key={lx} position={[lx, 1.98, 0]}>
                <cylinderGeometry args={[0.048, 0.082, 3.96, 10]} />
                <meshStandardMaterial color="#18120f" roughness={0.4} metalness={0.6} transparent opacity={0.95} />
              </mesh>
            ))}
            <mesh position={[0, 3.92, 0]}>
              <boxGeometry args={[5.75, 0.11, 0.16]} />
              <meshStandardMaterial color="#1f1713" roughness={0.35} metalness={0.65} transparent opacity={0.95} />
            </mesh>
            <mesh position={[0, 3.74, 0]}>
              <boxGeometry args={[5.15, 0.026, 0.08]} />
              <meshBasicMaterial color={i % 2 === 0 ? GOLD_LIGHT : CYBER_ACCENT} transparent opacity={0.78} />
            </mesh>
            <mesh position={[0, 3.44, 0]}>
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
        <mesh ref={pulseRingRef} position={[0, -0.79, 0.08]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.52, 0.64, 36]} />
          <meshBasicMaterial color={GOLD_LIGHT} transparent opacity={0.34} side={THREE.DoubleSide} />
        </mesh>

        {/* Poly Pizza CC0 Animated Rigged Robo Spidey Walking Forward (+Z) on Fluid Walkway */}
        <group position={[0, -0.76, 0]}>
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
  const { camera, size } = useThree();
  const lookTarget = useMemo(() => new THREE.Vector3(0, 0, 0), []);

  useFrame(() => {
    const p = scrollRef.current;
    const aspect = size.width / Math.max(1, size.height);
    const portraitMix = THREE.MathUtils.clamp((1.05 - aspect) / 0.5, 0, 1);
    const distScale = aspect < 1.0 ? THREE.MathUtils.clamp(1.06 / Math.max(aspect, 0.62), 1.0, 1.48) : 1.0;
    const parallaxGain = THREE.MathUtils.lerp(1.0, 0.35, portraitMix);
    const px = pointerRef.current.x * parallaxGain;
    const py = pointerRef.current.y * parallaxGain;

    const toLand = THREE.MathUtils.smoothstep(p, 0.18, 0.92);
    const toSpace = THREE.MathUtils.smoothstep(p, 1.18, 1.92);
    const toLabs = THREE.MathUtils.smoothstep(p, 2.22, 2.94);
    const toVault = THREE.MathUtils.smoothstep(p, 3.24, 3.94);
    const toContact = THREE.MathUtils.smoothstep(p, 4.24, 4.94);

    // Portal arc pulses peaking smoothly mid-transition (0.5, 1.5, 2.5, 3.5, 4.5)
    const arc01 = Math.sin(THREE.MathUtils.clamp((p - 0.18) / 0.74, 0, 1) * Math.PI);
    const arc12 = Math.sin(THREE.MathUtils.clamp((p - 1.18) / 0.74, 0, 1) * Math.PI);
    const arc23 = Math.sin(THREE.MathUtils.clamp((p - 2.22) / 0.72, 0, 1) * Math.PI);
    const arc34 = Math.sin(THREE.MathUtils.clamp((p - 3.24) / 0.7, 0, 1) * Math.PI);
    const arc45 = Math.sin(THREE.MathUtils.clamp((p - 4.24) / 0.7, 0, 1) * Math.PI);

    // Aspect-adaptive FOV + cinematic breathing during portal transitions
    const perspCam = camera as THREE.PerspectiveCamera;
    if (perspCam.fov !== undefined) {
      const frac = Math.max(0, p) - Math.floor(Math.max(0, p));
      const portalPulse = Math.pow(Math.sin(frac * Math.PI), 1.35);
      const baseFov = aspect < 0.68 ? 54 : aspect < 0.98 ? 48 : aspect < 1.25 ? 45 : 42;
      const desiredFov = baseFov + portalPulse * 5.2;
      if (Math.abs(perspCam.fov - desiredFov) > 0.04) {
        perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, desiredFov, 0.1);
        perspCam.updateProjectionMatrix();
      }
    }

    let landX: number;
    let landY: number;
    let landZ: number;
    let landLookX = THREE.MathUtils.lerp(-1.65, -0.06, portraitMix);
    let landLookY = THREE.MathUtils.lerp(0.28, -0.82, portraitMix);
    let landLookZ = 0;

    if (cyberFocusKey && p > 0.55 && p < 1.65) {
      const target = CYBER_CAMERA_TARGETS[cyberFocusKey];
      landX = target.pos[0];
      landY = target.pos[1];
      landZ = target.pos[2] * THREE.MathUtils.lerp(1, 1.25, portraitMix);
      landLookX = target.look[0];
      landLookY = target.look[1];
      landLookZ = target.look[2];
    } else {
      const landLocal = THREE.MathUtils.clamp((p - 0.72) / 0.8, 0, 1);
      const angle = landLocal * Math.PI * 0.72 - 0.36 + px * 0.2;
      const landRadius = 9.5 * distScale;
      landX = Math.sin(angle) * landRadius;
      landZ = Math.cos(angle) * landRadius;
      landY = THREE.MathUtils.lerp(3.55, 4.15, portraitMix) + py * 0.3;
    }

    const vAnchor = vaultFocusRef.current;

    const portPos = [0, THREE.MathUtils.lerp(0.08, -0.08, portraitMix), 4.35 * THREE.MathUtils.lerp(1, 1.22, portraitMix)];
    const spacePos = [px * 0.35, 0.34 + py * 0.25, 7.15 * distScale];
    const labsPos = [px * 0.28, 0.15 + py * 0.22, 6.4 * distScale];
    const vaultPos = [
      vAnchor.x * THREE.MathUtils.lerp(0.25, 0.12, portraitMix) + px * 0.42 + THREE.MathUtils.lerp(0.35, 0, portraitMix),
      THREE.MathUtils.lerp(3.65, 4.2, portraitMix) + py * 0.3,
      vAnchor.z * 0.2 + 12.4 * distScale,
    ];
    const contactPos = [px * 1.35, THREE.MathUtils.lerp(0.96, 0.88, portraitMix) + py * 0.68, 6.25 * distScale];

    let targetX = THREE.MathUtils.lerp(portPos[0], landX, toLand) + arc01 * 1.4;
    let targetY = THREE.MathUtils.lerp(portPos[1], landY, toLand) + arc01 * 0.85;
    let targetZ = THREE.MathUtils.lerp(portPos[2], landZ, toLand) + arc01 * 0.8;

    targetX = THREE.MathUtils.lerp(targetX, spacePos[0], toSpace) - arc12 * 1.65;
    targetY = THREE.MathUtils.lerp(targetY, spacePos[1], toSpace) + arc12 * 1.55;
    targetZ = THREE.MathUtils.lerp(targetZ, spacePos[2], toSpace) + arc12 * 1.85;

    targetX = THREE.MathUtils.lerp(targetX, labsPos[0], toLabs) + arc23 * 0.95;
    targetY = THREE.MathUtils.lerp(targetY, labsPos[1], toLabs) - arc23 * 0.45;
    targetZ = THREE.MathUtils.lerp(targetZ, labsPos[2], toLabs) - arc23 * 1.4;

    targetX = THREE.MathUtils.lerp(targetX, vaultPos[0], toVault) + arc34 * 1.25;
    targetY = THREE.MathUtils.lerp(targetY, vaultPos[1], toVault) + arc34 * 1.6;
    targetZ = THREE.MathUtils.lerp(targetZ, vaultPos[2], toVault) + arc34 * 1.2;

    targetX = THREE.MathUtils.lerp(targetX, contactPos[0], toContact) - arc45 * 1.1;
    targetY = THREE.MathUtils.lerp(targetY, contactPos[1], toContact) + arc45 * 1.15;
    targetZ = THREE.MathUtils.lerp(targetZ, contactPos[2], toContact) - arc45 * 0.85;

    camera.position.x += (targetX - camera.position.x) * 0.085;
    camera.position.y += (targetY - camera.position.y) * 0.085;
    camera.position.z += (targetZ - camera.position.z) * 0.085;

    let lx = THREE.MathUtils.lerp(0, landLookX, toLand);
    let ly = THREE.MathUtils.lerp(0, landLookY, toLand);
    let lz = THREE.MathUtils.lerp(0, landLookZ, toLand);

    lx = THREE.MathUtils.lerp(lx, THREE.MathUtils.lerp(-0.15, 0.0, portraitMix), toSpace);
    ly = THREE.MathUtils.lerp(ly, THREE.MathUtils.lerp(0, -0.82, portraitMix), toSpace);
    lz = THREE.MathUtils.lerp(lz, 0, toSpace);

    lx = THREE.MathUtils.lerp(lx, THREE.MathUtils.lerp(-0.1, 0.0, portraitMix), toLabs);
    ly = THREE.MathUtils.lerp(ly, THREE.MathUtils.lerp(0, -0.78, portraitMix), toLabs);
    lz = THREE.MathUtils.lerp(lz, 0, toLabs);

    lx = THREE.MathUtils.lerp(lx, vAnchor.x * THREE.MathUtils.lerp(0.25, 0.12, portraitMix) + THREE.MathUtils.lerp(0.35, 0, portraitMix), toVault);
    ly = THREE.MathUtils.lerp(ly, THREE.MathUtils.lerp(0.78, -0.58, portraitMix), toVault);
    lz = THREE.MathUtils.lerp(lz, vAnchor.z * 0.25 - 0.5, toVault);

    lx = THREE.MathUtils.lerp(lx, THREE.MathUtils.lerp(1.15, 0.0, portraitMix) + px * 2.15, toContact);
    ly = THREE.MathUtils.lerp(ly, THREE.MathUtils.lerp(0.26, -0.52, portraitMix) + py * 1.35, toContact);
    lz = THREE.MathUtils.lerp(lz, -3.0 + py * 0.85, toContact);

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
  const [isCompactDevice, setIsCompactDevice] = React.useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsCompactDevice(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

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
        shadows={!isCompactDevice}
        dpr={isCompactDevice ? [1, 1.35] : [1, 1.75]}
        camera={{ position: [0, 0.08, 4.35], fov: 42 }}
        gl={{ antialias: !isCompactDevice, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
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
        <Sparkles
          count={isCompactDevice ? 22 : 48}
          scale={[11, 6, 11]}
          size={1.6}
          speed={0.22}
          color={GOLD_LIGHT}
          opacity={0.34}
        />
        <PostProcessingEffects scrollRef={scrollProgressRef} theme={theme} />
      </Canvas>
    </div>
  );
};
