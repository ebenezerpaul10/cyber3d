import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Float, Html, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { soundEngine } from '../utils/soundEngine';

gsap.registerPlugin(ScrollTrigger);

interface Unified3DStageProps {
  theme: 'light' | 'dark';
  accentRgb: string;
  onInspectHotspot?: (label: string) => void;
}

function rgbStringToHex(rgb: string): string {
  const parts = rgb.split(',').map((n) => parseInt(n.trim(), 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '#00e5ff';
  return (
    '#' +
    parts
      .map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0'))
      .join('')
  );
}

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

// === STAGE 1: STEADY 3D SCULPTED PORTRAIT WITH CURSOR-DRIVEN YELLOW-ORANGE GLOW + PORTAL RING ===
const Portrait3DStage: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  accentHex: string;
}> = ({ scrollRef, pointerRef, accentHex }) => {
  const groupRef = useRef<THREE.Group>(null);
  const meshMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const cursorWarmLightRef = useRef<THREE.PointLight>(null);
  const cursorSpotLightRef = useRef<THREE.SpotLight>(null);
  const spotTarget = useMemo(() => new THREE.Object3D(), []);
  const portalRingRef = useRef<THREE.Mesh>(null);
  const outerPortalRingRef = useRef<THREE.Mesh>(null);

  const [albedoTex, depthTex, normalTex] = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const albedo = loader.load('./portrait/albedo.png');
    albedo.colorSpace = THREE.SRGBColorSpace;
    const depth = loader.load('./portrait/depth.png');
    const normal = loader.load('./portrait/normal.png');
    return [albedo, depth, normal];
  }, []);

  const { scene } = useThree();
  useEffect(() => {
    scene.add(spotTarget);
    return () => {
      scene.remove(spotTarget);
    };
  }, [scene, spotTarget]);

  const warmColor = useMemo(() => new THREE.Color('#ff9d2e'), []);
  const cyberColor = useMemo(() => new THREE.Color(accentHex), [accentHex]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = scrollRef.current; // 0..1
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    // Portal warp transition across scroll 0.03 -> 0.18
    const warp = THREE.MathUtils.smoothstep(p, 0.03, 0.18);
    const fade = 1 - warp;
    const visible = fade > 0.01;

    if (groupRef.current) {
      groupRef.current.visible = visible;
      // Model stays steady & professional (no goofy cursor rotation/head tilt!)
      groupRef.current.rotation.set(0, 0, 0);
      groupRef.current.position.set(0.62, -0.34, -warp * 2.2);
      const sc = 0.88 * (1 - warp * 0.25);
      groupRef.current.scale.set(sc, sc, sc);
    }

    if (meshMatRef.current) {
      meshMatRef.current.opacity = fade;
    }

    // ONLY the yellow-orangish glow / light moves with the cursor across the steady 3D model
    if (cursorWarmLightRef.current) {
      cursorWarmLightRef.current.intensity = (6.5 + Math.sin(t * 2) * 0.25) * fade;
      cursorWarmLightRef.current.position.x = THREE.MathUtils.lerp(
        cursorWarmLightRef.current.position.x,
        0.62 + px * 2.6,
        0.14
      );
      cursorWarmLightRef.current.position.y = THREE.MathUtils.lerp(
        cursorWarmLightRef.current.position.y,
        0.15 + py * 1.8,
        0.14
      );
      cursorWarmLightRef.current.position.z = 2.25;
    }

    if (cursorSpotLightRef.current) {
      cursorSpotLightRef.current.intensity = 15 * fade;
      cursorSpotLightRef.current.position.x = THREE.MathUtils.lerp(
        cursorSpotLightRef.current.position.x,
        0.62 + px * 3.0,
        0.12
      );
      cursorSpotLightRef.current.position.y = THREE.MathUtils.lerp(
        cursorSpotLightRef.current.position.y,
        0.4 + py * 2.0,
        0.12
      );
      spotTarget.position.set(0.62 + px * 0.35, 0.05 + py * 0.25, 0.15);
    }

    // Expanding Portal Rings during transition into Cyber Land
    if (portalRingRef.current) {
      portalRingRef.current.rotation.z = t * 0.22 + warp * 2.5;
      const portalScale = 1 + warp * 2.6;
      portalRingRef.current.scale.set(portalScale, portalScale, 1);
      const mat = portalRingRef.current.material as THREE.MeshStandardMaterial;
      mat.color.lerpColors(warmColor, cyberColor, warp);
      mat.emissive.lerpColors(warmColor, cyberColor, warp);
      mat.opacity = 0.65 * fade;
    }

    if (outerPortalRingRef.current) {
      outerPortalRingRef.current.visible = warp > 0.02 && warp < 0.98;
      outerPortalRingRef.current.rotation.z = -t * 0.6 - warp * 3.0;
      const oScale = 0.8 + warp * 3.4;
      outerPortalRingRef.current.scale.set(oScale, oScale, 1);
      const mat = outerPortalRingRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = Math.sin(warp * Math.PI) * 0.8;
    }
  });

  return (
    <group>
      <ambientLight intensity={0.48} color="#cbd5e1" />
      <pointLight position={[-2.6, 1.4, -1.0]} intensity={1.8} color="#ff9d2e" distance={9} />
      <pointLight position={[3.2, -0.5, -1.0]} intensity={1.3} color="#ffb74d" distance={9} />

      {/* Yellow-Orangish Light Following the Cursor */}
      <pointLight
        ref={cursorWarmLightRef}
        position={[0.8, 0.3, 2.25]}
        intensity={6.5}
        color="#ffa726"
        distance={8.5}
        decay={1.4}
      />
      <spotLight
        ref={cursorSpotLightRef}
        position={[0.8, 0.6, 3.4]}
        target={spotTarget}
        angle={0.55}
        penumbra={0.85}
        intensity={15}
        color="#ffbe44"
        distance={10}
      />

      <group ref={groupRef} position={[0.62, -0.34, 0]} scale={[0.88, 0.88, 0.88]}>
        {/* Gentle, accurate 3D relief (no pointy nose distortion) */}
        <mesh castShadow receiveShadow>
          <planeGeometry args={[3.35, 3.35, 224, 224]} />
          <meshStandardMaterial
            ref={meshMatRef}
            map={albedoTex}
            displacementMap={depthTex}
            displacementScale={0.14}
            displacementBias={-0.05}
            normalMap={normalTex}
            normalScale={new THREE.Vector2(0.85, 0.85)}
            roughness={0.55}
            metalness={0.06}
            transparent
            alphaTest={0.06}
          />
        </mesh>

        {/* Golden-to-Cyber Portal Ring */}
        <mesh ref={portalRingRef} position={[0, 0.15, -0.35]}>
          <torusGeometry args={[1.44, 0.012, 12, 80]} />
          <meshStandardMaterial
            color="#ff9d2e"
            emissive="#ff8c1a"
            emissiveIntensity={1.35}
            transparent
            opacity={0.65}
          />
        </mesh>

        {/* Secondary Warp Ring visible during scroll portal transition */}
        <mesh ref={outerPortalRingRef} position={[0, 0.15, -0.15]} visible={false}>
          <torusGeometry args={[1.65, 0.018, 12, 80]} />
          <meshStandardMaterial
            color={accentHex}
            emissive={accentHex}
            emissiveIntensity={1.6}
            transparent
            opacity={0}
          />
        </mesh>
      </group>
    </group>
  );
};

// === STAGE 2: CYBER LAND (ORIGINAL SCALE & FRAMING!) ===
function useTerminalScreenTexture(accentHex: string) {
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

    ctx.fillStyle = '#0a0e17';
    ctx.fillRect(0, 0, 512, 320);

    ctx.fillStyle = '#131b2e';
    ctx.fillRect(8, 8, 496, 22);
    ctx.fillStyle = accentHex;
    ctx.font = 'bold 11px monospace';
    ctx.fillText('HYPRLAND // KALI-OS', 16, 23);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('WS:[1][2][3]', 220, 23);
    ctx.fillStyle = '#22c55e';
    ctx.fillText('ETH0: UP', 430, 23);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 36, 290, 276);
    ctx.fillStyle = '#0e1422';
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
      ctx.fillStyle = idx < 2 ? accentHex : idx === 9 ? '#22c55e' : '#cbd5e1';
      ctx.fillText(line, 18, 60 + idx * 24);
    });

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(306, 36, 198, 276);
    ctx.fillStyle = '#0e1422';
    ctx.fillRect(307, 37, 196, 274);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('PACKET STREAM', 318, 58);

    for (let i = 0; i < 10; i++) {
      const h = 14 + Math.abs(Math.sin(t * 2.5 + i * 0.7)) * 75;
      ctx.fillStyle = i % 3 === 0 ? accentHex : '#38bdf8';
      ctx.fillRect(320 + i * 17, 165 - h, 10, h);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px monospace';
    ctx.fillText('SOC MODE: ACTIVE', 318, 205);
    ctx.fillText('DUAL-BOOT: READY', 318, 228);
    ctx.fillStyle = '#22c55e';
    ctx.fillText('● FIREWALL ON', 318, 255);

    texture.needsUpdate = true;
  });

  return texture;
}

function useSocRadarTexture(accentHex: string) {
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

    ctx.fillStyle = '#080c14';
    ctx.fillRect(0, 0, 400, 300);

    const cx = 135;
    const cy = 155;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1.5;
    [32, 64, 96].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    const angle = t * 1.6;
    ctx.strokeStyle = accentHex;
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
      ctx.fillStyle = i === 0 ? accentHex : '#22c55e';
      ctx.globalAlpha = 0.4 + pulse * 0.6;
      ctx.beginPath();
      ctx.arc(bx, by, 4 + pulse * 2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('SIEM // WAZUH', 255, 55);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '11px monospace';
    ctx.fillText('EVENTS: 14,820', 255, 88);
    ctx.fillText('ALERTS: 0 CRIT', 255, 114);
    ctx.fillText('RULES:  SIGMA', 255, 140);
    ctx.fillText('PCAP:   CLEAN', 255, 166);
    ctx.fillStyle = '#22c55e';
    ctx.fillText('STATUS: GUARD', 255, 205);

    texture.needsUpdate = true;
  });

  return texture;
}

const CyberLandStage: React.FC<{
  theme: 'light' | 'dark';
  accentHex: string;
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  onInspectHotspot?: (label: string) => void;
}> = ({ theme, accentHex, scrollRef, pointerRef, onInspectHotspot }) => {
  const rootRef = useRef<THREE.Group>(null);
  const groupRef = useRef<THREE.Group>(null);
  const orbitRingRef = useRef<THREE.Mesh>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const radarDishRef = useRef<THREE.Group>(null);
  const [hoveredPart, setHoveredPart] = React.useState<string | null>(null);

  const leftScreenTex = useTerminalScreenTexture(accentHex);
  const rightScreenTex = useSocRadarTexture(accentHex);
  const isDark = theme === 'dark';

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const p = scrollRef.current;

    // Cyber Land materializes across scroll 0.08 -> 0.22 at full original scale (1.0!)
    const enter = THREE.MathUtils.smoothstep(p, 0.08, 0.22);
    const active = enter > 0.01;

    if (rootRef.current) {
      rootRef.current.visible = active;
      rootRef.current.position.set(0, THREE.MathUtils.lerp(-1.4, 0, enter), THREE.MathUtils.lerp(-4.5, 0, enter));
      const sc = THREE.MathUtils.lerp(0.5, 1.0, enter);
      rootRef.current.scale.set(sc, sc, sc);
    }

    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.25) * 0.07 + pointerRef.current.x * 0.05;
    }
    if (orbitRingRef.current) {
      orbitRingRef.current.rotation.z = t * 0.35;
    }
    if (outerRingRef.current) {
      outerRingRef.current.rotation.z = -t * 0.2;
      outerRingRef.current.rotation.x = Math.PI / 2.2 + Math.sin(t * 0.4) * 0.08;
    }
    if (radarDishRef.current) {
      radarDishRef.current.rotation.y = t * 0.85;
    }
  });

  const handleClick = (label: string) => {
    soundEngine.playClick();
    onInspectHotspot?.(label);
  };

  return (
    <group ref={rootRef}>
      <ambientLight intensity={isDark ? 0.58 : 1.0} />
      <directionalLight position={[6, 10, 6]} intensity={isDark ? 1.3 : 1.55} />
      <pointLight position={[-3.5, 3.5, 2.5]} intensity={1.8} color={accentHex} distance={12} />
      <pointLight position={[3.2, 2.2, -2.2]} intensity={1.1} color="#38bdf8" distance={10} />

      <Float speed={1.4} rotationIntensity={0.07} floatIntensity={0.32}>
        <group ref={groupRef} position={[0, -0.35, 0]}>
          {/* Floating Cyber Island Base */}
          <mesh position={[0, 0, 0]} receiveShadow castShadow>
            <cylinderGeometry args={[2.95, 2.7, 0.32, 8]} />
            <meshStandardMaterial
              color={isDark ? '#141b2d' : '#d6dae0'}
              roughness={0.55}
              metalness={0.25}
            />
          </mesh>
          <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[2.86, 0.032, 12, 8]} />
            <meshStandardMaterial color={accentHex} emissive={accentHex} emissiveIntensity={1.3} />
          </mesh>
          <mesh position={[0, -0.68, 0]} castShadow>
            <cylinderGeometry args={[2.6, 0.75, 1.08, 8]} />
            <meshStandardMaterial
              color={isDark ? '#0b101b' : '#94a3b8'}
              roughness={0.85}
              metalness={0.15}
            />
          </mesh>
          <mesh position={[0, -1.35, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.55, 0.7, 6]} />
            <meshStandardMaterial
              color={accentHex}
              emissive={accentHex}
              emissiveIntensity={1.1}
              roughness={0.2}
              metalness={0.8}
            />
          </mesh>

          {/* Hacker / SOC Desk */}
          <group position={[0, 0.16, -0.15]}>
            <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.45, 0.09, 1.15]} />
              <meshStandardMaterial color={isDark ? '#1e293b' : '#262932'} roughness={0.35} metalness={0.45} />
            </mesh>
            <mesh position={[0, 0.72, 0.58]}>
              <boxGeometry args={[2.4, 0.025, 0.02]} />
              <meshStandardMaterial color={accentHex} emissive={accentHex} emissiveIntensity={1.4} />
            </mesh>
            {[
              [-1.08, 0.36, -0.45],
              [1.08, 0.36, -0.45],
              [-1.08, 0.36, 0.45],
              [1.08, 0.36, 0.45],
            ].map(([x, y, z], idx) => (
              <mesh key={idx} position={[x, y, z]} castShadow>
                <boxGeometry args={[0.08, 0.72, 0.08]} />
                <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.3} />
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
                <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.2} />
              </mesh>
              <mesh position={[0, -0.48, 0]}>
                <boxGeometry args={[0.42, 0.03, 0.24]} />
                <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.2} />
              </mesh>
              <mesh castShadow>
                <boxGeometry args={[1.42, 0.84, 0.06]} />
                <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.6} />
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
                <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.2} />
              </mesh>
              <mesh castShadow>
                <boxGeometry args={[0.84, 0.68, 0.05]} />
                <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.6} />
              </mesh>
              <mesh position={[0, 0, 0.03]}>
                <planeGeometry args={[0.77, 0.61]} />
                <meshBasicMaterial map={rightScreenTex} />
              </mesh>
            </group>

            {/* Keyboard & Mouse */}
            <mesh position={[-0.18, 0.78, 0.24]} rotation={[0.04, 0, 0]} castShadow>
              <boxGeometry args={[0.72, 0.035, 0.24]} />
              <meshStandardMaterial color="#111827" roughness={0.4} />
            </mesh>
            <mesh position={[-0.18, 0.8, 0.24]} rotation={[0.04, 0, 0]}>
              <boxGeometry args={[0.66, 0.015, 0.19]} />
              <meshStandardMaterial color={accentHex} emissive={accentHex} emissiveIntensity={0.65} />
            </mesh>
            <mesh position={[0.38, 0.785, 0.25]} castShadow>
              <boxGeometry args={[0.11, 0.04, 0.17]} />
              <meshStandardMaterial color="#1e293b" roughness={0.3} />
            </mesh>

            {/* Coffee Mug */}
            <group position={[-0.9, 0.86, 0.2]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.075, 0.068, 0.17, 16]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.25} />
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
                <meshStandardMaterial color="#334155" metalness={0.7} />
              </mesh>
              <mesh position={[0, 0.06, 0]}>
                <cylinderGeometry args={[0.32, 0.32, 0.05, 5]} />
                <meshStandardMaterial color="#1e293b" metalness={0.6} />
              </mesh>
              <mesh position={[0, 0.52, 0]} castShadow>
                <boxGeometry args={[0.56, 0.09, 0.52]} />
                <meshStandardMaterial color="#0f172a" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.92, 0.22]} rotation={[-0.1, 0, 0]} castShadow>
                <boxGeometry args={[0.52, 0.75, 0.09]} />
                <meshStandardMaterial color="#0f172a" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0.96, 0.17]} rotation={[-0.1, 0, 0]}>
                <boxGeometry args={[0.14, 0.52, 0.02]} />
                <meshStandardMaterial color={accentHex} emissive={accentHex} emissiveIntensity={0.8} />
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
              <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.55} />
            </mesh>
            {[0.34, 0.12, -0.1, -0.32].map((y, i) => (
              <group key={i} position={[0, y, 0.285]}>
                <mesh>
                  <boxGeometry args={[0.5, 0.12, 0.02]} />
                  <meshStandardMaterial color="#1e293b" />
                </mesh>
                <mesh position={[-0.18, 0, 0.015]}>
                  <sphereGeometry args={[0.022, 8, 8]} />
                  <meshStandardMaterial
                    color={i % 2 === 0 ? '#22c55e' : accentHex}
                    emissive={i % 2 === 0 ? '#22c55e' : accentHex}
                    emissiveIntensity={1.8}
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
              <meshStandardMaterial color="#334155" metalness={0.6} />
            </mesh>
            <mesh position={[0, 0.42, 0.08]} rotation={[0.55, 0, 0]} castShadow>
              <sphereGeometry args={[0.35, 16, 12, 0, Math.PI * 2, 0, 0.9]} />
              <meshStandardMaterial
                color={isDark ? '#1e293b' : '#475569'}
                side={THREE.DoubleSide}
                metalness={0.5}
              />
            </mesh>
            <mesh position={[0, 0.52, 0.2]}>
              <sphereGeometry args={[0.055, 12, 12]} />
              <meshStandardMaterial color={accentHex} emissive={accentHex} emissiveIntensity={2} />
            </mesh>
          </group>

          {/* Orbiting Torus Rings */}
          <mesh ref={orbitRingRef} position={[0, 0.95, 0]} rotation={[Math.PI / 2.3, 0.2, 0]}>
            <torusGeometry args={[3.35, 0.022, 16, 80]} />
            <meshStandardMaterial
              color={accentHex}
              emissive={accentHex}
              emissiveIntensity={0.85}
              roughness={0.15}
              metalness={0.9}
            />
          </mesh>
          <mesh ref={outerRingRef} position={[0, 1.05, 0]} rotation={[Math.PI / 2.1, -0.25, 0]}>
            <torusGeometry args={[3.75, 0.014, 16, 90]} />
            <meshStandardMaterial
              color={isDark ? '#94a3b8' : '#334155'}
              roughness={0.2}
              metalness={0.85}
            />
          </mesh>

          {hoveredPart && (
            <Html position={[0, 2.35, 0]} center distanceFactor={8}>
              <div className="canvas-tooltip">{hoveredPart} — click to inspect</div>
            </Html>
          )}
        </group>
      </Float>

      <ContactShadows
        position={[0, -2.1, 0]}
        opacity={isDark ? 0.35 : 0.2}
        scale={11}
        blur={2.4}
        far={5}
      />
    </group>
  );
};

// === CINEMATIC CAMERA RIG: PORTRAIT VIEW -> PORTAL DIVE -> ORIGINAL CYBER LAND FRAMING ===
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

    // 0 -> 0.18: Portrait Stage transitioning through portal into Cyber Land
    const landBlend = THREE.MathUtils.smoothstep(p, 0.06, 0.22);
    // Portal dive dip around p=0.11 for dramatic transition motion
    const divePulse = Math.sin(THREE.MathUtils.clamp((p - 0.04) / 0.16, 0, 1) * Math.PI);

    // Original Cyber Land orbit calculation (matches initial Cyber Land size & distance!)
    const landProgress = THREE.MathUtils.clamp((p - 0.18) / 0.82, 0, 1);
    const orbitAngle = landProgress * Math.PI * 1.15 - 0.32 + px * 0.22;
    const landRadius = 7.25 - Math.sin(landProgress * Math.PI) * 1.0;
    const landCamX = Math.sin(orbitAngle) * landRadius;
    const landCamZ = Math.cos(orbitAngle) * landRadius;
    const landCamY = 3.05 - landProgress * 0.6 + py * 0.35;

    // Portrait camera position
    const portCamX = 0;
    const portCamY = 0.08;
    const portCamZ = 4.35 - divePulse * 1.6;

    const targetX = THREE.MathUtils.lerp(portCamX, landCamX, landBlend);
    const targetY = THREE.MathUtils.lerp(portCamY, landCamY, landBlend);
    const targetZ = THREE.MathUtils.lerp(portCamZ, landCamZ, landBlend);

    camera.position.x += (targetX - camera.position.x) * 0.08;
    camera.position.y += (targetY - camera.position.y) * 0.08;
    camera.position.z += (targetZ - camera.position.z) * 0.08;

    const landLookX = THREE.MathUtils.lerp(-1.15, 0, Math.min(1, landProgress * 3));
    const lookX = THREE.MathUtils.lerp(0, landLookX, landBlend);
    const lookY = THREE.MathUtils.lerp(0, 0.55, landBlend);
    lookTarget.set(lookX, lookY, 0);
    camera.lookAt(lookTarget);
  });

  return null;
};

export const Unified3DStage: React.FC<Unified3DStageProps> = ({
  theme,
  accentRgb,
  onInspectHotspot,
}) => {
  const scrollProgressRef = useRef(0);
  const pointerRef = useGlobalPointer();
  const accentHex = useMemo(() => rgbStringToHex(accentRgb), [accentRgb]);

  useEffect(() => {
    const trigger = ScrollTrigger.create({
      trigger: document.body,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        scrollProgressRef.current = self.progress;
      },
    });
    return () => {
      trigger.kill();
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
        <Portrait3DStage
          scrollRef={scrollProgressRef}
          pointerRef={pointerRef}
          accentHex={accentHex}
        />
        <CyberLandStage
          theme={theme}
          accentHex={accentHex}
          scrollRef={scrollProgressRef}
          pointerRef={pointerRef}
          onInspectHotspot={onInspectHotspot}
        />
        <Sparkles
          count={42}
          scale={[8, 5, 8]}
          size={1.8}
          speed={0.3}
          color="#ffb74d"
          opacity={0.4}
        />
      </Canvas>
    </div>
  );
};
