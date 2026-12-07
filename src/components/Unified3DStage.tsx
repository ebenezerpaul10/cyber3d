import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Float, Html, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { soundEngine } from '../utils/soundEngine';

interface Unified3DStageProps {
  theme: 'light' | 'dark';
  onInspectHotspot?: (label: string) => void;
}

const GOLD = '#b98a3d';
const GOLD_LIGHT = '#dec89f';
const CYBER_ACCENT = '#38bdf8';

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

// Helper for smooth band visibility across chapterFloat [0..6]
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
    const count = 1400;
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
            gl_PointSize = clamp((24.0 / -mv.z) * (0.75 + 0.45 * sin(uTime * 1.3 + aOffset)), 1.5, 9.0);
            vAlpha = 0.22 + 0.28 * (0.5 + 0.5 * sin(uTime * 0.9 + aOffset));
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

// === CHAPTER 1: STEADY 3D PORTRAIT + KINETIC ASTROLABE CONSTELLATION ===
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

    if (baseLightRef.current) {
      baseLightRef.current.intensity = 1.12 * fade;
    }
    if (frontLightRef.current) {
      frontLightRef.current.intensity = 1.05 * fade;
    }

    // Subtle warm yellow-orangish cursor highlight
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

    if (ticksRef.current) {
      ticksRef.current.rotation.z = t * 0.06;
    }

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

        {/* Primary golden editorial halo */}
        <mesh ref={haloRef} position={[0, 0.15, -0.35]}>
          <torusGeometry args={[1.44, 0.009, 12, 96]} />
          <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.95} transparent opacity={0.58} />
        </mesh>

        {/* Tilted orbital astrolabe meridian arc */}
        <mesh ref={meridianRef} position={[0, 0.15, -0.45]}>
          <torusGeometry args={[1.66, 0.005, 10, 96]} />
          <meshStandardMaterial
            color={GOLD_LIGHT}
            emissive={GOLD}
            emissiveIntensity={0.65}
            transparent
            opacity={0.35}
          />
        </mesh>

        {/* Precision azimuth degree ticks */}
        <group ref={ticksRef} position={[0, 0.15, -0.4]}>
          {tickAngles.map((a, idx) => (
            <mesh
              key={idx}
              position={[Math.cos(a) * 1.54, Math.sin(a) * 1.54, 0]}
              rotation={[0, 0, a]}
            >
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

        {/* Crystal-Clear Optical Glass Lens Orbs (Distorting Typography reference) */}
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

// === CHAPTER 2: CYBER LAND (ISOMETRIC HACKER SOC DESK ISLAND + PACKET ARCS) ===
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
  onInspectHotspot?: (label: string) => void;
}> = ({ theme, scrollRef, pointerRef, onInspectHotspot }) => {
  const rootRef = useRef<THREE.Group>(null);
  const groupRef = useRef<THREE.Group>(null);
  const orbitRingRef = useRef<THREE.Mesh>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const radarDishRef = useRef<THREE.Group>(null);
  const sentinelBotRef = useRef<THREE.Group>(null);
  const sentinelHeadRef = useRef<THREE.Group>(null);
  const packetOrbsRef = useRef<Array<THREE.Mesh | null>>([]);
  const [hoveredPart, setHoveredPart] = React.useState<string | null>(null);

  const leftScreenTex = useTerminalScreenTexture();
  const rightScreenTex = useSocRadarTexture();
  const isDark = theme === 'dark';

  // Curved telemetry packet arcs linking server rack -> monitors -> radar dish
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

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      rootRef.current.position.set(0, THREE.MathUtils.lerp(-1.2, 0, w), 0);
      const sc = THREE.MathUtils.lerp(0.68, 1.0, w);
      rootRef.current.scale.set(sc, sc, sc);
    }

    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.22) * 0.08 + pointerRef.current.x * 0.06;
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
      const pt = curve.getPointAt(u);
      orb.position.copy(pt);
    });
  });

  const handleClick = (label: string) => {
    soundEngine.playClick();
    onInspectHotspot?.(label);
  };

  return (
    <group ref={rootRef}>
      <ambientLight intensity={isDark ? 1.15 : 1.35} />
      <directionalLight position={[6, 10, 6]} intensity={isDark ? 1.75 : 1.7} color="#fff7eb" />
      <pointLight position={[-3.5, 4.2, 3.2]} intensity={2.8} color={GOLD_LIGHT} distance={16} />
      <pointLight position={[3.2, 2.4, -2.2]} intensity={1.8} color={CYBER_ACCENT} distance={12} />

      <Float speed={1.3} rotationIntensity={0.05} floatIntensity={0.28}>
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

          {/* Desk & Monitors */}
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
            <group
              position={[-0.28, 1.24, -0.25]}
              onPointerOver={() => setHoveredPart('Kali Hyprland Workstation')}
              onPointerOut={() => setHoveredPart(null)}
              onClick={() => handleClick('Kali Linux (Hyprland) + Dual-Boot Telemetry')}
            >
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
              onPointerOver={() => setHoveredPart('SIEM / Wazuh Radar')}
              onPointerOut={() => setHoveredPart(null)}
              onClick={() => handleClick('SOC SIEM Detection & Packet Telemetry')}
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

            {/* Keyboard & Mouse */}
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

            {/* Coffee Mug */}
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

            {/* Chair */}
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
            onPointerOver={() => setHoveredPart('Lab Server & Packet Sink')}
            onPointerOut={() => setHoveredPart(null)}
            onClick={() => handleClick('Lab Server Rack: Wazuh / Suricata / PCAP Capture')}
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
            onPointerOver={() => setHoveredPart('Packet & Wi-Fi Scanner')}
            onPointerOut={() => setHoveredPart(null)}
            onClick={() => handleClick('Packet & Wireless Recon Telemetry Dish')}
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

          {/* R4X / Rememberall Cursor-Tracking Sentinel Companion Orb */}
          <group
            ref={sentinelBotRef}
            position={[2.05, 1.18, 0.95]}
            onPointerOver={() => setHoveredPart('R4X Sentinel Companion')}
            onPointerOut={() => setHoveredPart(null)}
            onClick={() => handleClick('R4X / Rememberall Sentinel — Cursor-Tracking SOC Bot')}
          >
            {/* Glossy Dark Obsidian Glass Body */}
            <mesh castShadow>
              <sphereGeometry args={[0.34, 32, 32]} />
              <meshPhysicalMaterial
                color="#0d0b10"
                metalness={0.25}
                roughness={0.06}
                clearcoat={1}
                clearcoatRoughness={0.05}
              />
            </mesh>
            {/* Equator bronze seam */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.342, 0.012, 10, 48]} />
              <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.1} />
            </mesh>
            {/* Glowing vertical capsule visor eyes (||) */}
            <mesh position={[-0.085, 0.02, 0.315]}>
              <capsuleGeometry args={[0.032, 0.085, 8, 12]} />
              <meshStandardMaterial color="#ffffff" emissive="#e0f2fe" emissiveIntensity={2.4} />
            </mesh>
            <mesh position={[0.085, 0.02, 0.315]}>
              <capsuleGeometry args={[0.032, 0.085, 8, 12]} />
              <meshStandardMaterial color="#ffffff" emissive="#e0f2fe" emissiveIntensity={2.4} />
            </mesh>
            {/* Floating BB-8 Magnetic Crown Dome */}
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
            {/* Soft under-orb aura */}
            <mesh position={[0, -0.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.16, 0.42, 32]} />
              <meshBasicMaterial color="#8b5cf6" transparent opacity={0.28} side={THREE.DoubleSide} />
            </mesh>
          </group>

          {/* Live Curved Telemetry Packet Conduits & Travelling Data Orbs */}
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

          {/* Orbiting Bronze Torus Rings */}
          <mesh ref={orbitRingRef} position={[0, 0.95, 0]} rotation={[Math.PI / 2.3, 0.2, 0]}>
            <torusGeometry args={[3.35, 0.02, 16, 80]} />
            <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.8} roughness={0.2} metalness={0.9} />
          </mesh>
          <mesh ref={outerRingRef} position={[0, 1.05, 0]} rotation={[Math.PI / 2.1, -0.25, 0]}>
            <torusGeometry args={[3.75, 0.013, 16, 90]} />
            <meshStandardMaterial color={GOLD_LIGHT} roughness={0.25} metalness={0.85} />
          </mesh>

          {hoveredPart && (
            <Html position={[0, 2.35, 0]} center distanceFactor={8}>
              <div className="canvas-tooltip">{hoveredPart} — click to inspect</div>
            </Html>
          )}
        </group>
      </Float>

      <ContactShadows position={[0, -2.1, 0]} opacity={isDark ? 0.35 : 0.18} scale={11} blur={2.4} far={5} />
    </group>
  );
};

// === CHAPTER 3: CUSTOM GLSL LIQUID DEFENSE CORE + 5 PRECISION GYROSCOPE RINGS ===
const DefenseLatticeChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ scrollRef, pointerRef }) => {
  const rootRef = useRef<THREE.Group>(null);
  const coreShaderRef = useRef<THREE.ShaderMaterial>(null);
  const ringsRef = useRef<Array<THREE.Mesh | null>>([]);
  const nodesRef = useRef<THREE.Group>(null);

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
    const w = chapterWeight(p, 1.76, 1.98, 2.58, 2.8);

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.3, 1.0, w);
      rootRef.current.scale.set(sc, sc, sc);
      rootRef.current.position.set(1.75, Math.sin(t * 0.9) * 0.12, 0);
      rootRef.current.rotation.y = t * 0.14 + pointerRef.current.x * 0.28;
      rootRef.current.rotation.x = pointerRef.current.y * 0.18;
    }

    if (coreShaderRef.current) {
      coreShaderRef.current.uniforms.uTime.value = t;
      coreShaderRef.current.uniforms.uMouse.value.set(pointerRef.current.x, pointerRef.current.y);
    }

    ringsRef.current.forEach((ring, i) => {
      if (!ring) return;
      ring.rotation.x = t * (0.24 + i * 0.07) * (i % 2 === 0 ? 1 : -1);
      ring.rotation.y = t * (0.19 + i * 0.06);
    });

    if (nodesRef.current) {
      nodesRef.current.rotation.z = -t * 0.2;
    }
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={0.95} />
      <pointLight position={[2.5, 3, 3]} intensity={3.8} color={GOLD_LIGHT} />
      <pointLight position={[-2, -2, 2]} intensity={2.0} color={CYBER_ACCENT} />

      {/* Custom GLSL Morphing Liquid Obsidian-Gold Core */}
      <mesh>
        <icosahedronGeometry args={[0.7, 5]} />
        <shaderMaterial
          ref={coreShaderRef}
          uniforms={uniforms}
          vertexShader={`
            uniform float uTime;
            uniform vec2 uMouse;
            varying vec3 vNormal;
            varying vec3 vViewPos;
            varying float vDisp;

            void main() {
              float n = sin(position.x * 4.5 + uTime * 1.4 + uMouse.x * 1.8)
                      * cos(position.y * 4.5 - uTime * 1.2 + uMouse.y * 1.8)
                      * sin(position.z * 4.5 + uTime * 0.9);
              vDisp = n;
              vec3 displaced = position + normal * (n * 0.14);
              vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
              vViewPos = -mv.xyz;
              vNormal = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * mv;
            }
          `}
          fragmentShader={`
            varying vec3 vNormal;
            varying vec3 vViewPos;
            varying float vDisp;

            void main() {
              vec3 V = normalize(vViewPos);
              float fresnel = pow(1.0 - max(dot(normalize(vNormal), V), 0.0), 2.4);
              vec3 coreDark = vec3(0.11, 0.08, 0.06);
              vec3 gold = vec3(0.725, 0.541, 0.239);
              vec3 paleGold = vec3(0.92, 0.83, 0.65);
              vec3 cyanRim = vec3(0.22, 0.74, 0.97);

              vec3 col = mix(coreDark, gold, clamp(vDisp * 2.2 + 0.35, 0.0, 1.0));
              col = mix(col, paleGold, fresnel * 0.9);
              col += cyanRim * pow(fresnel, 4.0) * 0.35;
              gl_FragColor = vec4(col, 1.0);
            }
          `}
        />
      </mesh>

      {/* Outer harmonic wireframe shell */}
      <mesh>
        <icosahedronGeometry args={[0.92, 1]} />
        <meshStandardMaterial color={GOLD} wireframe emissive={GOLD} emissiveIntensity={0.7} transparent opacity={0.45} />
      </mesh>

      {[1.18, 1.48, 1.78, 2.08, 2.38].map((radius, idx) => (
        <mesh
          key={radius}
          ref={(el) => {
            ringsRef.current[idx] = el;
          }}
          rotation={[idx * 0.5, idx * 0.7, 0]}
        >
          <torusGeometry args={[radius, 0.018, 16, 96]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? GOLD : GOLD_LIGHT}
            emissive={GOLD}
            emissiveIntensity={idx % 2 === 0 ? 0.85 : 0.4}
            metalness={0.9}
            roughness={0.2}
          />
        </mesh>
      ))}

      {/* 5 Orbiting Domain Sentinel Orbs */}
      <group ref={nodesRef}>
        {[0, 1, 2, 3, 4].map((idx) => {
          const a = (idx / 5) * Math.PI * 2;
          return (
            <mesh key={idx} position={[Math.cos(a) * 2.38, Math.sin(a) * 2.38, 0]}>
              <octahedronGeometry args={[0.085, 0]} />
              <meshStandardMaterial
                color={idx === 1 ? CYBER_ACCENT : GOLD_LIGHT}
                emissive={idx === 1 ? CYBER_ACCENT : GOLD}
                emissiveIntensity={1.6}
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
};

// === CHAPTER 4: FLOATING MONOLITH VAULT + FIBER-OPTIC DATA CONDUITS ===
const MonolithChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ scrollRef, pointerRef }) => {
  const rootRef = useRef<THREE.Group>(null);
  const slabsRef = useRef<Array<THREE.Group | null>>([]);
  const pulseOrbsRef = useRef<Array<THREE.Mesh | null>>([]);
  const holoRingRef = useRef<THREE.Mesh>(null);

  const positions: Array<[number, number, number]> = useMemo(
    () => [
      [-1.15, 0.25, 0.4],
      [-0.38, -0.15, -0.35],
      [0.42, 0.3, 0.2],
      [1.18, -0.2, -0.2],
    ],
    []
  );

  const { conduitCurves, conduitGeos, fluidRibbonGeo } = useMemo(() => {
    const curves = [0, 1, 2].map((i) => {
      const a = positions[i];
      const b = positions[i + 1];
      return new THREE.CatmullRomCurve3([
        new THREE.Vector3(a[0], a[1] + 0.95, a[2]),
        new THREE.Vector3((a[0] + b[0]) * 0.5, Math.max(a[1], b[1]) + 1.4, (a[2] + b[2]) * 0.5),
        new THREE.Vector3(b[0], b[1] + 0.95, b[2]),
      ]);
    });
    const ribbonCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-1.45, -0.35, 0.72),
        new THREE.Vector3(-0.82, 0.85, -0.58),
        new THREE.Vector3(-0.18, -0.62, 0.65),
        new THREE.Vector3(0.46, 0.92, -0.52),
        new THREE.Vector3(1.12, -0.45, 0.68),
        new THREE.Vector3(1.52, 0.45, -0.35),
        new THREE.Vector3(0.55, -0.88, -0.62),
        new THREE.Vector3(-0.65, -0.78, -0.45),
      ],
      true
    );
    return {
      conduitCurves: curves,
      conduitGeos: curves.map((c) => new THREE.TubeGeometry(c, 28, 0.012, 8, false)),
      fluidRibbonGeo: new THREE.TubeGeometry(ribbonCurve, 140, 0.048, 16, true),
    };
  }, [positions]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = scrollRef.current;
    const w = chapterWeight(p, 2.76, 2.98, 3.58, 3.8);

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.35, 1.0, w);
      rootRef.current.scale.set(sc, sc, sc);
      rootRef.current.position.set(1.8, 0, 0);
      rootRef.current.rotation.y = -0.25 + pointerRef.current.x * 0.28 + (p - 3.0) * 0.65;
    }

    slabsRef.current.forEach((slab, idx) => {
      if (!slab) return;
      slab.position.y = positions[idx][1] + Math.sin(t * 1.1 + idx * 1.4) * 0.16;
      slab.rotation.y = Math.sin(t * 0.4 + idx) * 0.18;
    });

    pulseOrbsRef.current.forEach((orb, idx) => {
      if (!orb) return;
      const curve = conduitCurves[idx];
      const u = (t * 0.55 + idx * 0.3) % 1;
      orb.position.copy(curve.getPointAt(u));
    });

    if (holoRingRef.current) {
      holoRingRef.current.rotation.z = t * 0.25;
    }
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={0.95} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} color="#fff7eb" />
      <pointLight position={[2, 3, 4]} intensity={3.8} color={GOLD_LIGHT} />
      <pointLight position={[-3, -1, 2]} intensity={1.8} color={CYBER_ACCENT} />

      {positions.map((pos, idx) => (
        <group
          key={idx}
          position={pos}
          ref={(el) => {
            slabsRef.current[idx] = el;
          }}
        >
          <mesh castShadow>
            <boxGeometry args={[0.56, 1.75, 0.14]} />
            <meshStandardMaterial color="#1f1713" metalness={0.62} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <boxGeometry args={[0.42, 1.55, 0.01]} />
            <meshStandardMaterial color={GOLD} wireframe emissive={GOLD} emissiveIntensity={0.85} />
          </mesh>
          <mesh position={[0, 0.98, 0]}>
            <sphereGeometry args={[0.075, 14, 14]} />
            <meshStandardMaterial color={GOLD_LIGHT} emissive={GOLD} emissiveIntensity={1.7} />
          </mesh>
        </group>
      ))}

      {/* "Fluid Meets Solid" Iridescent Looping Ribbon Tube */}
      <mesh geometry={fluidRibbonGeo}>
        <meshPhysicalMaterial
          color="#38bdf8"
          emissive="#1d4ed8"
          emissiveIntensity={0.38}
          metalness={0.35}
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.05}
          iridescence={0.85}
          iridescenceIOR={1.45}
        />
      </mesh>

      {conduitGeos.map((geo, idx) => (
        <mesh key={idx} geometry={geo}>
          <meshBasicMaterial color={GOLD_LIGHT} transparent opacity={0.45} />
        </mesh>
      ))}
      {conduitCurves.map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            pulseOrbsRef.current[idx] = el;
          }}
        >
          <sphereGeometry args={[0.048, 10, 10]} />
          <meshStandardMaterial color={GOLD_LIGHT} emissive={GOLD} emissiveIntensity={2.2} />
        </mesh>
      ))}

      <mesh ref={holoRingRef} position={[0, -1.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.85, 0.015, 10, 8]} />
        <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.85} transparent opacity={0.55} />
      </mesh>
    </group>
  );
};

// === CHAPTER 5: GLASS KNOT VORTEX ARSENAL + HARMONIC CAGE ===
const ArsenalTorusChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ scrollRef, pointerRef }) => {
  const rootRef = useRef<THREE.Group>(null);
  const knotRef = useRef<THREE.Mesh>(null);
  const shaderRef = useRef<THREE.ShaderMaterial>(null);
  const cageRef = useRef<THREE.Mesh>(null);
  const nodesRef = useRef<THREE.Group>(null);

  const satPositions = useMemo(() => {
    return Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 === 0 ? 2.18 : 1.78;
      return [Math.cos(a) * r, Math.sin(a * 2) * 0.72, Math.sin(a) * r] as [number, number, number];
    });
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
    const w = chapterWeight(p, 3.76, 3.98, 4.58, 4.8);

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.35, 1.0, w);
      rootRef.current.scale.set(sc, sc, sc);
      rootRef.current.position.set(1.75, 0, 0);
    }

    if (knotRef.current) {
      knotRef.current.rotation.x = t * 0.28 + pointerRef.current.y * 0.32;
      knotRef.current.rotation.y = t * 0.38 + pointerRef.current.x * 0.36;
    }

    if (shaderRef.current) {
      shaderRef.current.uniforms.uTime.value = t;
      shaderRef.current.uniforms.uMouse.value.set(pointerRef.current.x, pointerRef.current.y);
    }

    if (cageRef.current) {
      cageRef.current.rotation.y = -t * 0.22;
      cageRef.current.rotation.z = t * 0.14;
    }

    if (nodesRef.current) {
      nodesRef.current.rotation.y = -t * 0.26;
      nodesRef.current.rotation.x = Math.sin(t * 0.35) * 0.14;
    }
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={1.1} />
      <pointLight position={[3, 3, 4]} intensity={4.8} color={GOLD_LIGHT} />
      <pointLight position={[-3, -2, 2]} intensity={2.4} color={GOLD} />

      {/* 3x5 Intertwined Glass Knot Vortex */}
      <mesh ref={knotRef}>
        <torusKnotGeometry args={[0.9, 0.185, 240, 32, 3, 5]} />
        <shaderMaterial
          ref={shaderRef}
          uniforms={uniforms}
          vertexShader={`
            varying vec3 vNormal;
            varying vec3 vViewPos;
            varying vec3 vPos;
            void main() {
              vPos = position;
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              vViewPos = -mv.xyz;
              vNormal = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * mv;
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec2 uMouse;
            varying vec3 vNormal;
            varying vec3 vViewPos;
            varying vec3 vPos;

            void main() {
              vec3 N = normalize(vNormal);
              vec3 V = normalize(vViewPos);
              vec3 L1 = normalize(vec3(1.8 + uMouse.x * 2.2, 2.2 + uMouse.y * 2.2, 3.0));
              vec3 L2 = normalize(vec3(-2.0, -1.5, 1.5));
              float spec1 = pow(max(dot(reflect(-L1, N), V), 0.0), 64.0);
              float spec2 = pow(max(dot(reflect(-L2, N), V), 0.0), 32.0);
              float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

              vec3 obsidianGlass = vec3(0.06, 0.05, 0.07);
              vec3 bronzeRim = vec3(0.87, 0.72, 0.45);
              vec3 violetTint = vec3(0.58, 0.38, 0.95);
              vec3 chromeHi = vec3(0.98, 0.96, 0.92);
              float flow = 0.5 + 0.5 * sin(vPos.x * 3.5 + vPos.y * 3.5 - uTime * 2.1);

              vec3 col = obsidianGlass;
              col = mix(col, mix(bronzeRim, violetTint, flow * 0.42), fresnel * 0.88);
              col += chromeHi * spec1 * 1.15;
              col += violetTint * spec2 * 0.45;
              gl_FragColor = vec4(col, 1.0);
            }
          `}
        />
      </mesh>

      {/* Inner Counter-Rotating Harmonic Cage */}
      <mesh ref={cageRef}>
        <dodecahedronGeometry args={[1.48, 0]} />
        <meshStandardMaterial color={GOLD} wireframe emissive={GOLD} emissiveIntensity={0.45} transparent opacity={0.28} />
      </mesh>

      <group ref={nodesRef}>
        {satPositions.map((pos, idx) => (
          <mesh key={idx} position={pos}>
            {idx % 2 === 0 ? <octahedronGeometry args={[0.095, 0]} /> : <sphereGeometry args={[0.055, 10, 10]} />}
            <meshStandardMaterial color={GOLD_LIGHT} emissive={GOLD} emissiveIntensity={0.95} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

// === CHAPTER 6 & 7: HOLOGRAPHIC CORE-DUMP MEMORY SLICES + LASER SCAN BEAM ===
const CoreDumpSlicesChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ scrollRef, pointerRef }) => {
  const rootRef = useRef<THREE.Group>(null);
  const slicesRef = useRef<Array<THREE.Group | null>>([]);
  const scanBeamRef = useRef<THREE.Mesh>(null);

  const pinOffsets: Array<[number, number]> = useMemo(
    () => [
      [-0.75, -0.75],
      [0.75, -0.75],
      [-0.75, 0.75],
      [0.75, 0.75],
    ],
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = scrollRef.current;
    const w = THREE.MathUtils.smoothstep(p, 4.76, 4.98);

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.4, 1.0, w);
      rootRef.current.scale.set(sc, sc, sc);
      rootRef.current.position.set(1.75, 0, 0);
      rootRef.current.rotation.y = -0.35 + pointerRef.current.x * 0.28;
      rootRef.current.rotation.x = 0.28 + pointerRef.current.y * 0.14;
    }

    slicesRef.current.forEach((slice, idx) => {
      if (!slice) return;
      const spread = 0.34 + Math.sin(t * 0.9 + idx * 0.6) * 0.04;
      slice.position.y = (idx - 2.5) * spread;
      slice.rotation.z = Math.sin(t * 0.4 + idx) * 0.05;
    });

    if (scanBeamRef.current) {
      scanBeamRef.current.position.y = Math.sin(t * 1.25) * 1.05;
    }
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={1.1} />
      <directionalLight position={[4, 5, 5]} intensity={1.6} color="#fff7eb" />
      <pointLight position={[2, 3, 4]} intensity={4.8} color={GOLD_LIGHT} />
      <pointLight position={[-2, -2, 2]} intensity={2.2} color={CYBER_ACCENT} />

      {[0, 1, 2, 3, 4, 5].map((idx) => {
        const size = 2.1 - idx * 0.12;
        return (
          <group
            key={idx}
            ref={(el) => {
              slicesRef.current[idx] = el;
            }}
            position={[0, (idx - 2.5) * 0.34, 0]}
          >
            <mesh>
              <boxGeometry args={[size, 0.065, size]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? '#2b221c' : GOLD}
                emissive={idx % 2 === 0 ? '#2b221c' : GOLD}
                emissiveIntensity={idx % 2 === 0 ? 0.14 : 0.3}
                metalness={0.48}
                roughness={0.28}
                transparent
                opacity={0.93}
              />
            </mesh>
            <mesh>
              <boxGeometry args={[size + 0.02, 0.07, size + 0.02]} />
              <meshBasicMaterial color={GOLD_LIGHT} wireframe transparent opacity={0.35} />
            </mesh>
          </group>
        );
      })}

      {/* Vertical Data Bus Columns */}
      {pinOffsets.map(([px, pz], idx) => (
        <mesh key={idx} position={[px, 0, pz]}>
          <cylinderGeometry args={[0.012, 0.012, 2.2, 8]} />
          <meshStandardMaterial color={GOLD_LIGHT} emissive={GOLD} emissiveIntensity={1.2} transparent opacity={0.65} />
        </mesh>
      ))}

      {/* Animated Forensic Memory Laser Scan Plane */}
      <mesh ref={scanBeamRef} position={[0, 0, 0]}>
        <boxGeometry args={[2.35, 0.016, 2.35]} />
        <meshBasicMaterial color={CYBER_ACCENT} transparent opacity={0.55} />
      </mesh>
    </group>
  );
};

// === CINEMATIC CAMERA RIG ACROSS ALL CHAPTERS ===
const CameraRig: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}> = ({ scrollRef, pointerRef }) => {
  const { camera } = useThree();
  const lookTarget = useMemo(() => new THREE.Vector3(0, 0, 0), []);

  useFrame(() => {
    const p = scrollRef.current;
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    const toLand = THREE.MathUtils.smoothstep(p, 0.28, 0.92);
    const toGeom = THREE.MathUtils.smoothstep(p, 1.56, 1.98);

    const landLocal = THREE.MathUtils.clamp((p - 0.72) / 0.8, 0, 1);
    const angle = landLocal * Math.PI * 0.75 - 0.34 + px * 0.2;
    const landRadius = 9.8;
    const landX = Math.sin(angle) * landRadius;
    const landZ = Math.cos(angle) * landRadius;
    const landY = 3.85 + py * 0.32;

    const portX = 0;
    const portY = 0.08;
    const portZ = 4.35;

    const geomX = px * 0.32;
    const geomY = 0.28 + py * 0.24;
    const geomZ = 6.5;

    const midX = THREE.MathUtils.lerp(portX, landX, toLand);
    const midY = THREE.MathUtils.lerp(portY, landY, toLand);
    const midZ = THREE.MathUtils.lerp(portZ, landZ, toLand);

    const targetX = THREE.MathUtils.lerp(midX, geomX, toGeom);
    const targetY = THREE.MathUtils.lerp(midY, geomY, toGeom);
    const targetZ = THREE.MathUtils.lerp(midZ, geomZ, toGeom);

    camera.position.x += (targetX - camera.position.x) * 0.08;
    camera.position.y += (targetY - camera.position.y) * 0.08;
    camera.position.z += (targetZ - camera.position.z) * 0.08;

    const landLookX = -1.75;
    const geomLookX = -0.15;
    const lookX = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0, landLookX, toLand), geomLookX, toGeom);
    const lookY = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0, 0.25, toLand), 0, toGeom);
    lookTarget.set(lookX, lookY, 0);
    camera.lookAt(lookTarget);
  });

  return null;
};

const CHAPTER_IDS = ['home', 'cyber-land', 'focus', 'labs', 'arsenal', 'coredump', 'contact'];

export const Unified3DStage: React.FC<Unified3DStageProps> = ({ theme, onInspectHotspot }) => {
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

  return (
    <div className="canvas-backdrop" aria-hidden="true">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [0, 0.08, 4.35], fov: 42 }}
        gl={{ antialias: true, alpha: true }}
      >
        <CameraRig scrollRef={scrollProgressRef} pointerRef={pointerRef} />
        <RibbonParticleField scrollRef={scrollProgressRef} pointerRef={pointerRef} />
        <PortraitChapter3D scrollRef={scrollProgressRef} pointerRef={pointerRef} />
        <CyberLandChapter3D
          theme={theme}
          scrollRef={scrollProgressRef}
          pointerRef={pointerRef}
          onInspectHotspot={onInspectHotspot}
        />
        <DefenseLatticeChapter3D scrollRef={scrollProgressRef} pointerRef={pointerRef} />
        <MonolithChapter3D scrollRef={scrollProgressRef} pointerRef={pointerRef} />
        <ArsenalTorusChapter3D scrollRef={scrollProgressRef} pointerRef={pointerRef} />
        <CoreDumpSlicesChapter3D scrollRef={scrollProgressRef} pointerRef={pointerRef} />
        <Sparkles count={40} scale={[9, 5, 9]} size={1.6} speed={0.28} color={GOLD_LIGHT} opacity={0.38} />
      </Canvas>
    </div>
  );
};
