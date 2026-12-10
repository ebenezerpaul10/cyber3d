import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { soundEngine } from '../utils/soundEngine';

export interface VaultNode {
  id: string;
  code: string;
  label: string;
  sub: string;
  x: number;
  z: number;
  rotY: number;
  color: string;
  shape: 'octa' | 'ico' | 'torus' | 'box' | 'prism';
}

// Architectural semicircular constellation framed cleanly to the right of the HUD
export const VAULT_NODES: VaultNode[] = [
  {
    id: 'Network & Recon',
    code: '01',
    label: 'RECON & WIRE',
    sub: 'Nmap · Wireshark · tshark',
    x: -2.25,
    z: 0.75,
    rotY: 0.44,
    color: '#38bdf8',
    shape: 'octa',
  },
  {
    id: 'SOC, Blue Team & DFIR',
    code: '02',
    label: 'SOC & DFIR',
    sub: 'Splunk · Wazuh · Volatility',
    x: -1.1,
    z: -2.15,
    rotY: 0.2,
    color: '#dec89f',
    shape: 'ico',
  },
  {
    id: 'Offensive & Web AppSec',
    code: '03',
    label: 'APPSEC OFFENSIVE',
    sub: 'Burp · FFUF · SQLMap',
    x: 0.35,
    z: -3.2,
    rotY: 0,
    color: '#e5a95e',
    shape: 'prism',
  },
  {
    id: 'Systems & Scripting',
    code: '04',
    label: 'SYSTEMS & KALI',
    sub: 'Hyprland · Python · C++',
    x: 1.8,
    z: -2.05,
    rotY: -0.22,
    color: '#34d399',
    shape: 'box',
  },
  {
    id: 'Core Dump Field Notes',
    code: '05',
    label: 'FIELD NOTES',
    sub: 'PCAP & Triage Playbooks',
    x: 2.9,
    z: 0.78,
    rotY: -0.46,
    color: '#dec89f',
    shape: 'torus',
  },
];

export type RobotGait = 'Walk' | 'Run' | 'Jump' | 'Idle';

const GOLD = '#b98a3d';
const GOLD_LIGHT = '#dec89f';
const CYBER_ACCENT = '#38bdf8';

function chapterWeight(p: number, inStart: number, inEnd: number, outStart: number, outEnd: number): number {
  const enter = THREE.MathUtils.smoothstep(p, inStart, inEnd);
  const exit = 1 - THREE.MathUtils.smoothstep(p, outStart, outEnd);
  return Math.min(enter, exit);
}

// === POLY PIZZA CC0 ANIMATED RIGGED ROBOT WITH CHEERFUL HAPPY BLINKING ^ ^ EYES ===
export const AnimatedRobotMascot: React.FC<{
  activeAnim: RobotGait;
  onInteract?: () => void;
}> = ({ activeAnim, onInteract }) => {
  const { scene, animations } = useGLTF('./models/robot.glb');
  const groupRef = useRef<THREE.Group>(null);
  const bodyBobRef = useRef<THREE.Group>(null);
  const happyEyesGroupRef = useRef<THREE.Group | null>(null);
  const { actions } = useAnimations(animations, groupRef);
  const [normScale, setNormScale] = React.useState(1);

  useEffect(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    setNormScale(2.15 / maxDim);

    // Replace dark red Eye lens with glossy midnight visor & attach joyful ^ ^ eyes onto the Eye bone
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (m && m.name === 'Eye' && m instanceof THREE.MeshStandardMaterial) {
            m.color.set('#0a0910');
            m.emissive.set('#050508');
            m.emissiveIntensity = 0.2;
            m.roughness = 0.08;
            m.metalness = 0.35;
          }
        });
      }
    });

    const eyeBone = scene.getObjectByName('Eye');
    if (eyeBone) {
      const existing = eyeBone.getObjectByName('HappyVisorEyes');
      if (existing) eyeBone.remove(existing);

      const eyesMount = new THREE.Group();
      eyesMount.name = 'HappyVisorEyes';
      eyesMount.position.set(0, -0.00001, 0.00081);

      const eyeMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
      const cheekMat = new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.85 });

      [-0.00027, 0.00027].forEach((ex) => {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(0.000175, 0.000052, 10, 24, Math.PI * 0.92),
          eyeMat
        );
        arc.position.set(ex, 0.00004, 0);
        arc.rotation.z = Math.PI * 0.04;
        eyesMount.add(arc);

        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.000072, 10, 10), cheekMat);
        cheek.position.set(ex * 1.24, -0.00015, -0.00002);
        cheek.scale.set(1.25, 0.68, 0.4);
        eyesMount.add(cheek);
      });

      const smile = new THREE.Mesh(
        new THREE.TorusGeometry(0.000145, 0.000036, 8, 20, Math.PI * 0.78),
        eyeMat
      );
      smile.position.set(0, -0.00014, 0);
      smile.rotation.z = Math.PI + Math.PI * 0.11;
      eyesMount.add(smile);

      happyEyesGroupRef.current = eyesMount;
      eyeBone.add(eyesMount);
    }
  }, [scene]);

  useEffect(() => {
    if (!actions) return;
    const key = Object.keys(actions).find((k) => k.endsWith(`|${activeAnim}`)) || Object.keys(actions)[0];
    if (!key) return;
    Object.values(actions).forEach((a) => a?.fadeOut(0.28));
    const act = actions[key];
    if (act) {
      act.reset().fadeIn(0.28).play();
    }
  }, [actions, activeAnim]);

  useFrame(({ clock }) => {
    if (!bodyBobRef.current) return;
    const t = clock.getElapsedTime();
    if (activeAnim === 'Walk') {
      bodyBobRef.current.position.y = Math.abs(Math.sin(t * 5.2)) * 0.04;
    } else if (activeAnim === 'Run') {
      bodyBobRef.current.position.y = Math.abs(Math.sin(t * 9.0)) * 0.07;
    } else {
      bodyBobRef.current.position.y = Math.sin(t * 2.0) * 0.02;
    }

    if (happyEyesGroupRef.current) {
      const blinkCycle = t % 3.4;
      const isBlinking = blinkCycle > 3.24 && blinkCycle < 3.38;
      const targetScaleY = isBlinking ? 0.18 : 1.0;
      happyEyesGroupRef.current.scale.y = THREE.MathUtils.lerp(
        happyEyesGroupRef.current.scale.y,
        targetScaleY,
        0.38
      );
    }
  });

  return (
    <group
      ref={bodyBobRef}
      rotation={[0, 0.08, 0]}
      onClick={(e) => {
        e.stopPropagation();
        soundEngine.playClick();
        onInteract?.();
      }}
    >
      <primitive ref={groupRef} object={scene} scale={normScale} />
    </group>
  );
};

// === ACT V: MONUMENTAL ZERO-TRUST DEFENSE ARCHITECTURE VAULT (REPLACES CAR SANDBOX) ===
export const DefenseVaultChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  activeZoneId: string;
  onSelectZone: (zoneId: string) => void;
  focusAnchorRef: React.MutableRefObject<THREE.Vector3>;
}> = ({ scrollRef, pointerRef, activeZoneId, onSelectZone, focusAnchorRef }) => {
  const rootRef = useRef<THREE.Group>(null);
  const astrolabeGroupRef = useRef<THREE.Group>(null);
  const gimbalRefs = useRef<Array<THREE.Mesh | null>>([]);
  const coreMeshRef = useRef<THREE.Mesh>(null);
  const emblemRefs = useRef<Array<THREE.Mesh | null>>([]);
  const streamMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const radarRingMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const floorShaderRef = useRef<THREE.ShaderMaterial>(null);
  const showLabelsRef = useRef(false);
  const [showLabels, setShowLabels] = React.useState(false);

  const activeNode = useMemo(
    () => VAULT_NODES.find((n) => n.id === activeZoneId) || VAULT_NODES[0],
    [activeZoneId]
  );

  // Obsidian Architectural Grid Floor + Active Domain Sonar Shader
  const floorUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPulseOrigin: { value: new THREE.Vector2(VAULT_NODES[0].x, VAULT_NODES[0].z) },
      uAccent: { value: new THREE.Color(VAULT_NODES[0].color) },
    }),
    []
  );

  // Sweeping Bezier Data-Conduit Curves linking each Monolith to the Central Astrolabe Core
  const conduitGeos = useMemo(() => {
    return VAULT_NODES.map((node) => {
      const start = new THREE.Vector3(node.x, 1.35, node.z);
      const mid = new THREE.Vector3(node.x * 0.48, 2.25, node.z * 0.48 - 0.3);
      const end = new THREE.Vector3(0, 1.68, -0.35);
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([start, mid, end]), 44, 0.022, 8, false);
    });
  }, []);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollRef.current;
    const w = chapterWeight(p, 3.5, 3.92, 4.5, 4.92);

    const nextShow = w > 0.55;
    if (nextShow !== showLabelsRef.current) {
      showLabelsRef.current = nextShow;
      setShowLabels(nextShow);
    }

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.72, 0.92, w);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(2.85, -0.58, 0);
      rootRef.current.rotation.y = pointerRef.current.x * 0.045;
      rootRef.current.rotation.x = pointerRef.current.y * 0.02;
    }

    if (w <= 0.01) return;

    // Smoothly track active monolith + central vault focal midpoint for CameraRig
    focusAnchorRef.current.lerp(
      new THREE.Vector3(activeNode.x * 0.24, 0.72, activeNode.z * 0.25),
      0.06
    );

    if (floorShaderRef.current) {
      floorShaderRef.current.uniforms.uTime.value = t;
      floorShaderRef.current.uniforms.uPulseOrigin.value.lerp(
        new THREE.Vector2(activeNode.x, activeNode.z),
        0.08
      );
      floorShaderRef.current.uniforms.uAccent.value.lerp(new THREE.Color(activeNode.color), 0.08);
    }

    // Align central cryptographic Astrolabe smoothly toward active monolith azimuth
    if (astrolabeGroupRef.current) {
      const targetYaw = Math.atan2(activeNode.x, activeNode.z + 0.35);
      astrolabeGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        astrolabeGroupRef.current.rotation.y,
        targetYaw,
        0.05
      );
    }

    gimbalRefs.current.forEach((ring, idx) => {
      if (!ring) return;
      const dir = idx % 2 === 0 ? 1 : -1;
      ring.rotation.z += dt * (0.28 + idx * 0.11) * dir;
      ring.rotation.x = 0.45 * idx + Math.sin(t * 0.45 + idx) * 0.18;
    });

    if (coreMeshRef.current) {
      coreMeshRef.current.rotation.y += dt * 0.6;
      coreMeshRef.current.rotation.x = Math.sin(t * 0.7) * 0.25;
      const mat = coreMeshRef.current.material as THREE.ShaderMaterial;
      if (mat.uniforms?.uTime) mat.uniforms.uTime.value = t;
      if (mat.uniforms?.uAccent) {
        mat.uniforms.uAccent.value.lerp(new THREE.Color(activeNode.color), 0.08);
      }
    }

    emblemRefs.current.forEach((emb, idx) => {
      if (!emb) return;
      const isSelected = VAULT_NODES[idx].id === activeZoneId;
      emb.rotation.y += dt * (isSelected ? 1.55 : 0.65);
      emb.rotation.x = Math.sin(t * 0.9 + idx) * 0.22;
      emb.position.y = 2.68 + Math.sin(t * 1.8 + idx * 1.3) * 0.08;
    });

    streamMatsRef.current.forEach((sMat, idx) => {
      if (!sMat) return;
      const isSelected = VAULT_NODES[idx].id === activeZoneId;
      sMat.uniforms.uTime.value = t;
      sMat.uniforms.uActive.value = THREE.MathUtils.lerp(
        sMat.uniforms.uActive.value,
        isSelected ? 1.0 : 0.22,
        0.1
      );
    });

    radarRingMatsRef.current.forEach((rMat, idx) => {
      if (!rMat) return;
      const isSelected = VAULT_NODES[idx].id === activeZoneId;
      rMat.uniforms.uTime.value = t;
      rMat.uniforms.uActive.value = THREE.MathUtils.lerp(
        rMat.uniforms.uActive.value,
        isSelected ? 1.0 : 0.35,
        0.1
      );
    });
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={1.0} />
      <directionalLight position={[6, 12, 8]} intensity={1.85} color="#fff7eb" castShadow />
      <pointLight position={[-4, 5, 4]} intensity={2.6} color={GOLD_LIGHT} distance={22} />
      <pointLight position={[4, 4, -5]} intensity={2.2} color={CYBER_ACCENT} distance={22} />

      {/* Architectural Obsidian Floor Grid + Active Sonar Wave Shader */}
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[52, 52]} />
        <shaderMaterial
          ref={floorShaderRef}
          transparent
          depthWrite={false}
          uniforms={floorUniforms}
          vertexShader={`
            varying vec3 vWorldPos;
            varying vec2 vUv;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec2 uPulseOrigin;
            uniform vec3 uAccent;
            varying vec3 vWorldPos;
            varying vec2 vUv;
            void main() {
              vec2 coord = vWorldPos.xz;
              vec2 g = abs(fract(coord * 0.85 - 0.5) - 0.5) / fwidth(coord * 0.85);
              float fineLine = 1.0 - min(min(g.x, g.y), 1.0);

              vec2 mg = abs(fract(coord * 0.17 - 0.5) - 0.5) / fwidth(coord * 0.17);
              float majorLine = 1.0 - min(min(mg.x, mg.y), 1.0);

              float rad = length(coord - vec2(1.8, -0.35));
              float edgeFade = smoothstep(20.0, 4.5, rad);

              float sonarDist = length(coord - uPulseOrigin);
              float pulse = smoothstep(0.32, 0.0, abs(mod(sonarDist - uTime * 2.1, 7.5) - 1.2)) * exp(-sonarDist * 0.14);

              vec3 base = mix(vec3(0.035, 0.028, 0.024), vec3(0.072, 0.058, 0.048), smoothstep(12.0, 0.0, rad));
              vec3 gold = vec3(0.73, 0.54, 0.24);
              vec3 col = mix(base, gold, fineLine * 0.16 + majorLine * 0.24);
              col += uAccent * (pulse * 0.24 + fineLine * pulse * 0.35);
              gl_FragColor = vec4(col, edgeFade);
            }
          `}
        />
      </mesh>

      {/* Recessed Architectural Sanctuary Plinth */}
      <mesh position={[0, 0.04, -0.35]} receiveShadow>
        <cylinderGeometry args={[1.9, 2.15, 0.1, 48]} />
        <meshStandardMaterial color="#16110e" metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.095, -0.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.82, 1.88, 64]} />
        <meshBasicMaterial color={GOLD_LIGHT} transparent opacity={0.55} />
      </mesh>

      {/* Central Cryptographic Astrolabe Core Vault */}
      <group ref={astrolabeGroupRef} position={[0, 1.68, -0.35]}>
        {[1.32, 1.06, 0.8, 0.56].map((r, idx) => (
          <mesh
            key={r}
            ref={(el) => {
              gimbalRefs.current[idx] = el;
            }}
          >
            <torusGeometry args={[r, idx % 2 === 0 ? 0.016 : 0.011, 14, 96]} />
            <meshStandardMaterial
              color={idx === 1 ? CYBER_ACCENT : GOLD_LIGHT}
              emissive={idx === 1 ? CYBER_ACCENT : GOLD}
              emissiveIntensity={idx === 0 ? 0.65 : 0.9}
              metalness={0.85}
              roughness={0.18}
            />
          </mesh>
        ))}

        {/* Inner Prismatic Core Shader */}
        <mesh ref={coreMeshRef}>
          <icosahedronGeometry args={[0.36, 1]} />
          <shaderMaterial
            uniforms={{
              uTime: { value: 0 },
              uAccent: { value: new THREE.Color(activeNode.color) },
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
              uniform float uTime;
              uniform vec3 uAccent;
              varying vec3 vNormal;
              varying vec3 vView;
              void main() {
                vec3 N = normalize(vNormal);
                vec3 V = normalize(vView);
                float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.2);
                float pulse = 0.8 + 0.2 * sin(uTime * 2.4);
                vec3 obsidian = vec3(0.08, 0.06, 0.05);
                vec3 gold = vec3(0.87, 0.72, 0.45);
                vec3 rim = mix(gold, uAccent, 0.45);
                vec3 col = mix(obsidian, rim * 1.45 * pulse, fresnel);
                gl_FragColor = vec4(col, 1.0);
              }
            `}
          />
        </mesh>
      </group>

      {/* 5 Architectural Defense Monoliths + Shader Telemetry Conduits */}
      {VAULT_NODES.map((node, idx) => {
        const isCurrent = activeZoneId === node.id;
        return (
          <group key={node.id}>
            {/* Sweeping Shader Packet Conduit Linking Monolith -> Central Vault */}
            <mesh geometry={conduitGeos[idx]}>
              <shaderMaterial
                ref={(el) => {
                  streamMatsRef.current[idx] = el;
                }}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                uniforms={{
                  uTime: { value: 0 },
                  uActive: { value: isCurrent ? 1.0 : 0.22 },
                  uColor: { value: new THREE.Color(node.color) },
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
                  uniform float uActive;
                  uniform vec3 uColor;
                  varying vec2 vUv;
                  void main() {
                    float flow = fract(vUv.x * 2.2 - uTime * (0.45 + uActive * 0.75));
                    float packet = smoothstep(0.28, 0.0, abs(flow - 0.5));
                    float alpha = (0.14 + packet * 0.85) * uActive;
                    gl_FragColor = vec4(uColor * (1.1 + packet * 0.8), alpha);
                  }
                `}
              />
            </mesh>

            {/* Clickable Architectural Monolith Assembly */}
            <group
              position={[node.x, 0, node.z]}
              rotation={[0, node.rotY, 0]}
              onClick={(e) => {
                e.stopPropagation();
                soundEngine.playClick();
                onSelectZone(node.id);
              }}
            >
              {/* Floor Radar Sector Shader */}
              <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.92, 1.08, 48]} />
                <shaderMaterial
                  ref={(el) => {
                    radarRingMatsRef.current[idx] = el;
                  }}
                  transparent
                  depthWrite={false}
                  uniforms={{
                    uTime: { value: 0 },
                    uActive: { value: isCurrent ? 1.0 : 0.35 },
                    uColor: { value: new THREE.Color(node.color) },
                  }}
                  vertexShader={`
                    varying vec2 vUv;
                    varying vec3 vPos;
                    void main() {
                      vUv = uv;
                      vPos = position;
                      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    }
                  `}
                  fragmentShader={`
                    uniform float uTime;
                    uniform float uActive;
                    uniform vec3 uColor;
                    varying vec3 vPos;
                    void main() {
                      float ang = atan(vPos.y, vPos.x) + uTime * 1.1;
                      float sweep = 0.45 + 0.55 * sin(ang * 2.0);
                      gl_FragColor = vec4(uColor, sweep * (0.28 + 0.62 * uActive));
                    }
                  `}
                />
              </mesh>

              {/* Stepped Pedestal Base */}
              <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.18, 0.2, 0.72]} />
                <meshStandardMaterial color="#18120f" metalness={0.7} roughness={0.32} />
              </mesh>

              {/* Main Obsidian Slate Monolith Slab */}
              <mesh position={[0, 1.18, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.92, 2.04, 0.34]} />
                <meshPhysicalMaterial
                  color={isCurrent ? '#1f1814' : '#14100e'}
                  metalness={0.62}
                  roughness={0.22}
                  clearcoat={0.8}
                />
              </mesh>

              {/* Recessed Vertical Fiber-Optic Channel */}
              <mesh position={[0, 1.18, 0.175]}>
                <boxGeometry args={[0.045, 1.72, 0.02]} />
                <meshStandardMaterial
                  color={node.color}
                  emissive={node.color}
                  emissiveIntensity={isCurrent ? 2.4 : 0.65}
                />
              </mesh>

              {/* Crown Rim Collar */}
              <mesh position={[0, 2.21, 0]}>
                <boxGeometry args={[0.96, 0.035, 0.38]} />
                <meshStandardMaterial
                  color={GOLD_LIGHT}
                  emissive={node.color}
                  emissiveIntensity={isCurrent ? 1.1 : 0.25}
                  metalness={0.85}
                  roughness={0.2}
                />
              </mesh>

              {/* Floating Geometric Domain Emblem */}
              <mesh
                position={[0, 2.68, 0]}
                ref={(el) => {
                  emblemRefs.current[idx] = el;
                }}
                castShadow
              >
                {node.shape === 'octa' && <octahedronGeometry args={[0.22, 0]} />}
                {node.shape === 'ico' && <icosahedronGeometry args={[0.21, 0]} />}
                {node.shape === 'prism' && <coneGeometry args={[0.21, 0.38, 4]} />}
                {node.shape === 'box' && <boxGeometry args={[0.28, 0.28, 0.28]} />}
                {node.shape === 'torus' && <torusGeometry args={[0.18, 0.055, 12, 32]} />}
                <meshStandardMaterial
                  color={node.color}
                  emissive={node.color}
                  emissiveIntensity={isCurrent ? 1.85 : 0.65}
                  metalness={0.75}
                  roughness={0.2}
                />
              </mesh>

              {showLabels && (
                <Html position={[0, 3.18, 0]} center distanceFactor={11}>
                  <button
                    type="button"
                    className={`drive-beacon-label ${isCurrent ? 'is-active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      soundEngine.playClick();
                      onSelectZone(node.id);
                    }}
                  >
                    {node.code} · {node.label}
                  </button>
                </Html>
              )}
            </group>
          </group>
        );
      })}
    </group>
  );
};

useGLTF.preload('./models/robot.glb');
