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

// Precision semicircular defense blade architecture framed cleanly to the right of the HUD
export const VAULT_NODES: VaultNode[] = [
  {
    id: 'Network & Recon',
    code: '01',
    label: 'RECON & WIRE',
    sub: 'Nmap · Wireshark · tshark',
    x: -2.85,
    z: 1.25,
    rotY: 0.48,
    color: '#38bdf8',
    shape: 'octa',
  },
  {
    id: 'SOC, Blue Team & DFIR',
    code: '02',
    label: 'SOC & DFIR',
    sub: 'Splunk · Wazuh · Volatility',
    x: -1.55,
    z: -1.55,
    rotY: 0.24,
    color: '#dec89f',
    shape: 'ico',
  },
  {
    id: 'Offensive & Web AppSec',
    code: '03',
    label: 'APPSEC OFFENSIVE',
    sub: 'Burp · FFUF · SQLMap',
    x: 0.28,
    z: -3.45,
    rotY: 0,
    color: '#e5a95e',
    shape: 'prism',
  },
  {
    id: 'Systems & Scripting',
    code: '04',
    label: 'SYSTEMS & KALI',
    sub: 'Hyprland · Python · C++',
    x: 2.05,
    z: -1.45,
    rotY: -0.24,
    color: '#34d399',
    shape: 'box',
  },
  {
    id: 'Core Dump Field Notes',
    code: '05',
    label: 'FIELD NOTES',
    sub: 'PCAP & Triage Playbooks',
    x: 3.25,
    z: 1.28,
    rotY: -0.48,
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

    // Sleek dark obsidian visor + cheerful warm-gold ^ ^ eyes on the Eye bone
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
    Object.values(actions).forEach((a) => a?.fadeOut(0.24));
    const act = actions[key];
    if (act) {
      act.reset().fadeIn(0.24).play();
    }
  }, [actions, activeAnim]);

  useFrame(({ clock }) => {
    if (!bodyBobRef.current) return;
    const t = clock.getElapsedTime();
    if (activeAnim === 'Walk') {
      bodyBobRef.current.position.y = Math.abs(Math.sin(t * 5.2)) * 0.04;
    } else if (activeAnim === 'Run') {
      bodyBobRef.current.position.y = Math.abs(Math.sin(t * 9.8)) * 0.085;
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
      rotation={[0, 0.06, 0]}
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

// === ACT V: ZERO-TRUST SECURITY BLADE ARCHITECTURE & CRYPTOGRAPHIC VAULT ===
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
  const wireCageRefs = useRef<Array<THREE.Mesh | null>>([]);
  const streamMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const linkMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const radarRingMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const floorShaderRef = useRef<THREE.ShaderMaterial>(null);
  const sparkleMatRef = useRef<THREE.ShaderMaterial>(null);
  const showLabelsRef = useRef(false);
  const [showLabels, setShowLabels] = React.useState(false);

  const activeNode = useMemo(
    () => VAULT_NODES.find((n) => n.id === activeZoneId) || VAULT_NODES[0],
    [activeZoneId]
  );

  // Ultra-subtle boundaryless polar coordinate field + active domain sonar wave
  const floorUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPulseOrigin: { value: new THREE.Vector2(VAULT_NODES[0].x, VAULT_NODES[0].z) },
      uAccent: { value: new THREE.Color(VAULT_NODES[0].color) },
    }),
    []
  );

  // Random shelf sparkle points across all 15 glass blade surfaces (5 towers x 3 shelves)
  const shelfSparkleGeo = useMemo(() => {
    const perShelf = 14;
    const total = VAULT_NODES.length * 3 * perShelf;
    const pos = new Float32Array(total * 3);
    const seed = new Float32Array(total);
    const col = new Float32Array(total * 3);
    let pIdx = 0;
    let sIdx = 0;
    const shelfHeights = [0.68, 1.18, 1.68];

    VAULT_NODES.forEach((node) => {
      const c = new THREE.Color(node.color);
      const cosR = Math.cos(node.rotY);
      const sinR = Math.sin(node.rotY);
      shelfHeights.forEach((sy) => {
        for (let k = 0; k < perShelf; k++) {
          const lx = (Math.random() - 0.5) * 0.84;
          const lz = (Math.random() - 0.5) * 0.54;
          const ly = sy + (Math.random() - 0.5) * 0.09 + 0.03;
          pos[pIdx++] = node.x + lx * cosR + lz * sinR;
          pos[pIdx++] = ly;
          pos[pIdx++] = node.z - lx * sinR + lz * cosR;
          col[sIdx * 3] = c.r;
          col[sIdx * 3 + 1] = c.g;
          col[sIdx * 3 + 2] = c.b;
          seed[sIdx] = Math.random() * 12.0;
          sIdx++;
        }
      });
    });

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    return g;
  }, []);

  // Conduits linking each Blade Tower -> Central Vault Core
  const conduitGeos = useMemo(() => {
    return VAULT_NODES.map((node) => {
      const start = new THREE.Vector3(node.x, 1.35, node.z);
      const mid = new THREE.Vector3(node.x * 0.48, 2.25, node.z * 0.48 - 0.3);
      const end = new THREE.Vector3(0, 1.68, -0.35);
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([start, mid, end]), 44, 0.015, 8, false);
    });
  }, []);

  // Cross-node correlation links chaining adjacent security layers
  const crossLinkGeos = useMemo(() => {
    const geos: THREE.TubeGeometry[] = [];
    for (let i = 0; i < VAULT_NODES.length - 1; i++) {
      const a = VAULT_NODES[i];
      const b = VAULT_NODES[i + 1];
      const p0 = new THREE.Vector3(a.x, 0.72, a.z);
      const pMid = new THREE.Vector3((a.x + b.x) * 0.5, 1.15, (a.z + b.z) * 0.5 - 0.25);
      const p1 = new THREE.Vector3(b.x, 0.72, b.z);
      geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0, pMid, p1]), 32, 0.008, 6, false));
    }
    return geos;
  }, []);

  useFrame(({ clock, size }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollRef.current;
    const aspect = size.width / Math.max(1, size.height);
    const portraitMix = THREE.MathUtils.clamp((1.05 - aspect) / 0.5, 0, 1);
    const w = chapterWeight(p, 3.5, 3.92, 4.5, 4.92);

    const nextShow = w > 0.55;
    if (nextShow !== showLabelsRef.current) {
      showLabelsRef.current = nextShow;
      setShowLabels(nextShow);
    }

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.72, 0.88, w) * THREE.MathUtils.lerp(1, 0.66, portraitMix);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(
        THREE.MathUtils.lerp(3.25, 0.0, portraitMix),
        THREE.MathUtils.lerp(-0.58, 0.35, portraitMix),
        0
      );
      rootRef.current.rotation.y = pointerRef.current.x * 0.05;
      rootRef.current.rotation.x = pointerRef.current.y * 0.024;
    }

    if (w <= 0.01) return;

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

    if (sparkleMatRef.current) {
      sparkleMatRef.current.uniforms.uTime.value = t;
    }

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
      emb.position.y = 2.66 + Math.sin(t * 1.8 + idx * 1.3) * 0.06;
    });

    wireCageRefs.current.forEach((cage, idx) => {
      if (!cage) return;
      cage.rotation.y -= dt * 0.35;
    });

    streamMatsRef.current.forEach((sMat, idx) => {
      if (!sMat) return;
      const isSelected = VAULT_NODES[idx].id === activeZoneId;
      sMat.uniforms.uTime.value = t;
      sMat.uniforms.uActive.value = THREE.MathUtils.lerp(
        sMat.uniforms.uActive.value,
        isSelected ? 1.0 : 0.24,
        0.1
      );
    });

    linkMatsRef.current.forEach((lMat) => {
      if (!lMat) return;
      lMat.uniforms.uTime.value = t;
    });

    radarRingMatsRef.current.forEach((rMat, idx) => {
      if (!rMat) return;
      const isSelected = VAULT_NODES[idx].id === activeZoneId;
      rMat.uniforms.uTime.value = t;
      rMat.uniforms.uActive.value = THREE.MathUtils.lerp(
        rMat.uniforms.uActive.value,
        isSelected ? 1.0 : 0.32,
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

      {/* Randomized Multi-Origin Water Ripple Field — melts invisibly into cosmic void */}
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[46, 46]} />
        <shaderMaterial
          ref={floorShaderRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={floorUniforms}
          vertexShader={`
            varying vec3 vWorldPos;
            void main() {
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

            float hash12(vec2 p) {
              vec3 p3 = fract(vec3(p.xyx) * 0.1031);
              p3 += dot(p3, p3.yzx + 33.33);
              return fract((p3.x + p3.y) * p3.z);
            }

            float waterRipple(vec2 coord, float idx, float time) {
              float speed = 0.21 + idx * 0.032;
              float phaseRaw = time * speed + idx * 0.173;
              float cycle = floor(phaseRaw);
              float age = fract(phaseRaw);
              vec2 origin = vec2(
                (hash12(vec2(cycle, idx * 7.3)) - 0.5) * 9.5 + 1.8,
                (hash12(vec2(idx * 5.1, cycle)) - 0.5) * 7.0 - 0.8
              );
              float d = length(coord - origin);
              float ringR = age * 4.6;
              float crest1 = exp(-pow((d - ringR) * 4.4, 2.0));
              float crest2 = exp(-pow((d - max(0.0, ringR - 0.48)) * 5.2, 2.0)) * 0.62;
              float env = sin(age * 3.14159265) * smoothstep(5.0, 0.2, d);
              return (crest1 + crest2) * env;
            }

            void main() {
              vec2 coord = vWorldPos.xz;
              float rad = length(coord - vec2(1.8, -0.8));
              float edgeFade = smoothstep(14.5, 2.5, rad);

              float ringLine = smoothstep(0.035, 0.0, abs(fract(rad * 0.42) - 0.5));
              float randRipples = 0.0;
              for (int k = 0; k < 6; k++) {
                randRipples += waterRipple(coord, float(k), uTime);
              }

              float activeD = length(coord - uPulseOrigin);
              float activeWave = exp(-pow((activeD - mod(uTime * 1.45, 3.8)) * 3.8, 2.0)) * exp(-activeD * 0.32);

              vec3 gold = vec3(0.76, 0.58, 0.28);
              vec3 cyan = vec3(0.22, 0.74, 0.97);
              vec3 rippleCol = mix(gold, cyan, 0.42 + 0.38 * sin(uTime * 0.5 + rad * 0.4));

              vec3 col = gold * ringLine * 0.11 + rippleCol * randRipples * 0.34 + uAccent * (activeWave * 0.42 + ringLine * randRipples * 0.35);
              float alpha = (ringLine * 0.1 + randRipples * 0.34 + activeWave * 0.28) * edgeFade;
              gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
            }
          `}
        />
      </mesh>

      {/* Organic Twinkling Micro-Sparkles across All 5 Glass Shelf Towers */}
      <points geometry={shelfSparkleGeo}>
        <shaderMaterial
          ref={sparkleMatRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={{ uTime: { value: 0 } }}
          vertexShader={`
            uniform float uTime;
            attribute vec3 aColor;
            attribute float aSeed;
            varying vec3 vColor;
            varying float vTwinkle;
            void main() {
              vColor = aColor;
              float wave = sin(uTime * (2.6 + fract(aSeed) * 2.2) + aSeed * 6.283);
              vTwinkle = pow(max(0.0, 0.5 + 0.5 * wave), 5.0);
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * mv;
              gl_PointSize = clamp((20.0 + vTwinkle * 26.0) / -mv.z, 1.4, 7.5);
            }
          `}
          fragmentShader={`
            varying vec3 vColor;
            varying float vTwinkle;
            void main() {
              vec2 uv = gl_PointCoord - 0.5;
              float d = length(uv);
              if (d > 0.5) discard;
              float star = smoothstep(0.45, 0.02, abs(uv.x)) * smoothstep(0.12, 0.0, abs(uv.y))
                         + smoothstep(0.45, 0.02, abs(uv.y)) * smoothstep(0.12, 0.0, abs(uv.x));
              float core = smoothstep(0.38, 0.04, d);
              float glow = (core * 0.55 + star * 0.95) * vTwinkle;
              vec3 tint = mix(vColor, vec3(1.0, 0.96, 0.86), vTwinkle * 0.55);
              gl_FragColor = vec4(tint * 1.4, glow);
            }
          `}
        />
      </points>

      {/* Weightless Floating Astrolabe Plinth */}
      <mesh position={[0, 0.04, -0.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.68, 1.74, 64]} />
        <meshBasicMaterial color={GOLD_LIGHT} transparent opacity={0.42} />
      </mesh>
      <mesh position={[0, 0.02, -0.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.05, 1.08, 64]} />
        <meshBasicMaterial color={CYBER_ACCENT} transparent opacity={0.28} />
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
            <torusGeometry args={[r, idx % 2 === 0 ? 0.013 : 0.009, 14, 96]} />
            <meshStandardMaterial
              color={idx === 1 ? CYBER_ACCENT : GOLD_LIGHT}
              emissive={idx === 1 ? CYBER_ACCENT : GOLD}
              emissiveIntensity={idx === 0 ? 0.65 : 0.95}
              metalness={0.85}
              roughness={0.18}
            />
          </mesh>
        ))}

        {/* Inner Obsidian-Gold Quantum Core */}
        <mesh ref={coreMeshRef}>
          <icosahedronGeometry args={[0.38, 1]} />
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
                float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);
                float pulse = 0.82 + 0.18 * sin(uTime * 2.4);
                vec3 obsidian = vec3(0.035, 0.028, 0.024);
                vec3 gold = vec3(0.87, 0.72, 0.45);
                vec3 rim = mix(gold, uAccent, 0.45);
                vec3 col = mix(obsidian, rim * 1.45 * pulse, fresnel);
                gl_FragColor = vec4(col, 1.0);
              }
            `}
          />
        </mesh>
      </group>

      {/* Inter-Node Security Correlation Curves */}
      {crossLinkGeos.map((geo, idx) => (
        <mesh key={`link-${idx}`} geometry={geo}>
          <shaderMaterial
            ref={(el) => {
              linkMatsRef.current[idx] = el;
            }}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            uniforms={{
              uTime: { value: 0 },
              uColor: { value: new THREE.Color(VAULT_NODES[idx].color) },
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
              varying vec2 vUv;
              void main() {
                float p = fract(vUv.x * 1.5 - uTime * 0.42);
                float pkt = smoothstep(0.24, 0.0, abs(p - 0.5));
                gl_FragColor = vec4(uColor, 0.08 + pkt * 0.35);
              }
            `}
          />
        </mesh>
      ))}

      {/* 5 Suspended Smoked-Glass Security Blade Towers */}
      {VAULT_NODES.map((node, idx) => {
        const isCurrent = activeZoneId === node.id;
        return (
          <group key={node.id}>
            {/* Core Data Conduit */}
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
                  uActive: { value: isCurrent ? 1.0 : 0.24 },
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
                    float packet = smoothstep(0.26, 0.0, abs(flow - 0.5));
                    float alpha = (0.14 + packet * 0.85) * uActive;
                    gl_FragColor = vec4(uColor * (1.1 + packet * 0.8), alpha);
                  }
                `}
              />
            </mesh>

            <group
              position={[node.x, 0, node.z]}
              rotation={[0, node.rotY, 0]}
              onClick={(e) => {
                e.stopPropagation();
                soundEngine.playClick();
                onSelectZone(node.id);
              }}
            >
              {/* Spatial Floor Radar Sector */}
              <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.82, 0.94, 48]} />
                <shaderMaterial
                  ref={(el) => {
                    radarRingMatsRef.current[idx] = el;
                  }}
                  transparent
                  depthWrite={false}
                  uniforms={{
                    uTime: { value: 0 },
                    uActive: { value: isCurrent ? 1.0 : 0.32 },
                    uColor: { value: new THREE.Color(node.color) },
                  }}
                  vertexShader={`
                    varying vec3 vPos;
                    void main() {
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
                      float sweep = 0.4 + 0.6 * sin(ang * 2.0);
                      gl_FragColor = vec4(uColor, sweep * (0.24 + 0.62 * uActive));
                    }
                  `}
                />
              </mesh>

              {/* Full-Tower Volumetric Selection Glow Column (only active on selected shelf tower) */}
              {isCurrent && (
                <mesh position={[0, 1.38, 0]}>
                  <cylinderGeometry args={[0.76, 0.92, 2.52, 36, 1, true]} />
                  <shaderMaterial
                    transparent
                    depthWrite={false}
                    side={THREE.DoubleSide}
                    blending={THREE.AdditiveBlending}
                    uniforms={{ uColor: { value: new THREE.Color(node.color) } }}
                    vertexShader={`
                      varying vec2 vUv;
                      varying vec3 vNormal;
                      varying vec3 vView;
                      void main() {
                        vUv = uv;
                        vec4 mv = modelViewMatrix * vec4(position, 1.0);
                        vView = -mv.xyz;
                        vNormal = normalize(normalMatrix * normal);
                        gl_Position = projectionMatrix * mv;
                      }
                    `}
                    fragmentShader={`
                      uniform vec3 uColor;
                      varying vec2 vUv;
                      varying vec3 vNormal;
                      varying vec3 vView;
                      void main() {
                        float vFade = sin(vUv.y * 3.14159265);
                        vFade = pow(max(0.0, vFade), 1.45);
                        float edge = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 1.7);
                        float core = 0.14 + edge * 0.58;
                        gl_FragColor = vec4(uColor * 1.25, vFade * core * 0.42);
                      }
                    `}
                  />
                </mesh>
              )}

              {/* Floating Brushed-Titanium Foundation Ring */}
              <mesh position={[0, 0.2, 0]}>
                <cylinderGeometry args={[0.52, 0.58, 0.08, 6]} />
                <meshStandardMaterial
                  color="#181310"
                  emissive={node.color}
                  emissiveIntensity={isCurrent ? 0.55 : 0.04}
                  metalness={0.82}
                  roughness={0.25}
                />
              </mesh>

              {/* 4 Slender Architectural Corner Struts */}
              {[
                [-0.36, -0.22],
                [0.36, -0.22],
                [-0.36, 0.22],
                [0.36, 0.22],
              ].map(([sx, sz], si) => (
                <mesh key={si} position={[sx, 1.18, sz]}>
                  <cylinderGeometry args={[0.012, 0.012, 1.88, 8]} />
                  <meshStandardMaterial
                    color={isCurrent ? node.color : '#3c322b'}
                    emissive={node.color}
                    emissiveIntensity={isCurrent ? 0.85 : 0.05}
                    metalness={0.88}
                    roughness={0.2}
                  />
                </mesh>
              ))}

              {/* Vertical Optical Spine Linking All 3 Shelves */}
              <mesh position={[0, 1.18, -0.22]}>
                <cylinderGeometry args={[0.016, 0.016, 1.65, 10]} />
                <meshStandardMaterial
                  color={node.color}
                  emissive={node.color}
                  emissiveIntensity={isCurrent ? 1.1 : 0.35}
                />
              </mesh>

              {/* 3 Suspended Translucent Smoked-Glass Server Blades with Content-Specific Hardware Modules */}
              {[0.68, 1.18, 1.68].map((by, bi) => (
                <group key={bi} position={[0, by, 0]}>
                  <mesh>
                    <boxGeometry args={[0.82, 0.045, 0.52]} />
                    <meshPhysicalMaterial
                      color={isCurrent ? '#1d1917' : '#14100e'}
                      emissive={node.color}
                      emissiveIntensity={isCurrent ? 0.58 : 0.05}
                      metalness={0.42}
                      roughness={0.12}
                      clearcoat={1}
                      transparent
                      opacity={isCurrent ? 0.88 : 0.72}
                    />
                  </mesh>
                  {/* Luminous Shelf Edge Trim */}
                  <mesh position={[0, 0.025, 0.265]}>
                    <boxGeometry args={[0.8, 0.014, 0.012]} />
                    <meshBasicMaterial color={isCurrent ? '#ffffff' : bi === 1 ? node.color : GOLD_LIGHT} />
                  </mesh>

                  {/* Domain-Specific Miniature Shelf Hardware (matches Tower 01..05 theme) */}
                  {idx === 0 && (
                    /* 01 Recon & Wire: Packet Switch Blades & RF Transceiver Antennas */
                    <group position={[0, 0.055, 0]}>
                      {[-0.22, 0, 0.22].map((ax, ai) => (
                        <mesh key={ai} position={[ax, 0.04, -0.06]}>
                          <cylinderGeometry args={[0.012, 0.018, 0.14, 8]} />
                          <meshStandardMaterial color="#1f2937" emissive={node.color} emissiveIntensity={ai === 1 ? 0.9 : 0.35} />
                        </mesh>
                      ))}
                      <mesh position={[0, 0, 0.08]}>
                        <boxGeometry args={[0.58, 0.036, 0.14]} />
                        <meshStandardMaterial color="#161b22" metalness={0.75} roughness={0.25} />
                      </mesh>
                    </group>
                  )}

                  {idx === 1 && (
                    /* 02 SOC & DFIR: Forensics Memory Cartridges & SIEM Event Array */
                    <group position={[0, 0.05, 0]}>
                      {[-0.24, -0.08, 0.08, 0.24].map((cx, ci) => (
                        <mesh key={ci} position={[cx, 0.01, 0]}>
                          <boxGeometry args={[0.11, 0.055, 0.28]} />
                          <meshStandardMaterial
                            color="#191614"
                            emissive={ci % 2 === 0 ? '#4ade80' : node.color}
                            emissiveIntensity={isCurrent ? 0.75 : 0.28}
                            metalness={0.7}
                          />
                        </mesh>
                      ))}
                    </group>
                  )}

                  {idx === 2 && (
                    /* 03 AppSec Offensive: Layered Proxy Core & Hex Interception Fins */
                    <group position={[0, 0.055, 0]}>
                      <mesh position={[0, 0.015, 0]}>
                        <cylinderGeometry args={[0.18, 0.22, 0.055, 6]} />
                        <meshStandardMaterial color="#1f1713" emissive={node.color} emissiveIntensity={0.65} metalness={0.8} />
                      </mesh>
                      {[-0.26, 0.26].map((fx, fi) => (
                        <mesh key={fi} position={[fx, 0.01, 0.02]}>
                          <boxGeometry args={[0.07, 0.06, 0.32]} />
                          <meshStandardMaterial color="#241b16" metalness={0.75} />
                        </mesh>
                      ))}
                    </group>
                  )}

                  {idx === 3 && (
                    /* 04 Systems & Kali: Dual Compute Blades & Heatpipe Radiator Fin Stack */
                    <group position={[0, 0.052, 0]}>
                      {[-0.18, 0.18].map((rx, ri) => (
                        <mesh key={ri} position={[rx, 0.015, -0.02]}>
                          <cylinderGeometry args={[0.095, 0.095, 0.036, 16]} />
                          <meshStandardMaterial color="#141816" emissive={node.color} emissiveIntensity={0.55} metalness={0.8} />
                        </mesh>
                      ))}
                      <mesh position={[0, 0.02, 0.14]}>
                        <boxGeometry args={[0.56, 0.02, 0.04]} />
                        <meshBasicMaterial color={GOLD_LIGHT} />
                      </mesh>
                    </group>
                  )}

                  {idx === 4 && (
                    /* 05 Field Notes: Indexed Archival Holographic Glass Folios */
                    <group position={[0, 0.05, 0]}>
                      {[-0.22, -0.07, 0.08, 0.23].map((px, pi) => (
                        <mesh key={pi} position={[px, 0.02, 0]} rotation={[0, 0.12, 0.18]}>
                          <boxGeometry args={[0.04, 0.11, 0.3]} />
                          <meshPhysicalMaterial
                            color="#221b15"
                            emissive={GOLD_LIGHT}
                            emissiveIntensity={0.4 + pi * 0.12}
                            roughness={0.15}
                            metalness={0.6}
                          />
                        </mesh>
                      ))}
                    </group>
                  )}

                  {isCurrent && (
                    <mesh position={[0, -0.026, 0]}>
                      <planeGeometry args={[0.92, 0.62]} />
                      <meshBasicMaterial
                        color={node.color}
                        transparent
                        opacity={0.16}
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                        side={THREE.DoubleSide}
                      />
                    </mesh>
                  )}
                </group>
              ))}

              {/* Rotating Wireframe Schematic Core inside Tower */}
              <mesh
                position={[0, 1.44, 0]}
                ref={(el) => {
                  wireCageRefs.current[idx] = el;
                }}
              >
                <icosahedronGeometry args={[0.24, 0]} />
                <meshBasicMaterial
                  color={node.color}
                  wireframe
                  transparent
                  opacity={isCurrent ? 0.92 : 0.28}
                />
              </mesh>

              {/* Crown Telemetry Emblem */}
              <mesh
                position={[0, 2.66, 0]}
                ref={(el) => {
                  emblemRefs.current[idx] = el;
                }}
              >
                {node.shape === 'octa' && <octahedronGeometry args={[0.18, 0]} />}
                {node.shape === 'ico' && <icosahedronGeometry args={[0.17, 0]} />}
                {node.shape === 'prism' && <coneGeometry args={[0.17, 0.32, 4]} />}
                {node.shape === 'box' && <boxGeometry args={[0.23, 0.23, 0.23]} />}
                {node.shape === 'torus' && <torusGeometry args={[0.15, 0.045, 12, 32]} />}
                <meshStandardMaterial
                  color={node.color}
                  emissive={node.color}
                  emissiveIntensity={isCurrent ? 1.85 : 0.65}
                  metalness={0.8}
                  roughness={0.18}
                />
              </mesh>

              {showLabels && (
                <Html
                  position={[0, idx === 2 ? 3.85 : idx === 1 ? 3.55 : idx === 3 ? 3.25 : 3.05, 0]}
                  center
                  distanceFactor={11}
                >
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
