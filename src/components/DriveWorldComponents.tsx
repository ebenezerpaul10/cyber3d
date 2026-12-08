import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { soundEngine } from '../utils/soundEngine';
import { PROFILE } from '../data/portfolioData';

export interface DriveZone {
  id: string;
  label: string;
  sub: string;
  x: number;
  z: number;
  color: string;
}

// Sprawling Bruno-Simon open-world coordinates across a 36x32m drivable expanse
export const DRIVE_ZONES: DriveZone[] = [
  { id: 'Network & Recon', label: '01 RECON ZONE', sub: 'Nmap · Wireshark · tshark', x: -8.5, z: -7.5, color: '#38bdf8' },
  { id: 'SOC, Blue Team & DFIR', label: '02 SOC / DFIR', sub: 'Splunk · Wazuh · Volatility', x: 0.4, z: -10.5, color: '#b98a3d' },
  { id: 'Offensive & Web AppSec', label: '03 APPSEC LAB', sub: 'Burp · FFUF · SQLMap', x: 9.2, z: -6.8, color: '#f97316' },
  { id: 'Systems & Scripting', label: '04 OS & CODE', sub: 'Kali Hyprland · Python · C++', x: -8.2, z: 7.4, color: '#4ade80' },
  { id: 'Core Dump Field Notes', label: '05 CORE DUMP', sub: 'PCAP & Triage Playbooks', x: 8.6, z: 7.4, color: '#dec89f' },
];

export interface DriveControlState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  boost?: boolean;
  hop?: boolean;
}

export type RobotGait = 'Walk' | 'Run' | 'Jump' | 'Idle';

const GOLD = '#b98a3d';
const GOLD_LIGHT = '#dec89f';
const CYBER_ACCENT = '#38bdf8';

function chapterWeight(p: number, inStart: number, inEnd: number, outStart: number, outEnd: number): number {
  const enter = THREE.MathUtils.smoothstep(p, inStart, inEnd);
  const exit = 1 - THREE.MathUtils.smoothstep(p, outStart, outEnd);
  return Math.min(enter, exit);
}

function createFloorDecalTexture(lines: string[], accent = '#dec89f'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.55;
    ctx.strokeRect(18, 18, 476, 220);

    ctx.globalAlpha = 0.92;
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, i) => {
      ctx.font = i === 0 ? 'bold 34px monospace' : '600 24px monospace';
      const y = lines.length === 1 ? 128 : 96 + i * 58;
      ctx.fillText(line, 256, y, 444);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// === POLY PIZZA CC0 SPORTS CAR WITH BRUNO SIMON SUSPENSION, SPRING ANTENNA, BOOST & BRAKE LIGHTS ===
const SportsCarGLTF: React.FC<{
  speedRef: React.MutableRefObject<number>;
  steerRef: React.MutableRefObject<number>;
  pitchRef: React.MutableRefObject<number>;
  rollRef: React.MutableRefObject<number>;
  brakingRef: React.MutableRefObject<boolean>;
  boostingRef: React.MutableRefObject<boolean>;
}> = ({ speedRef, steerRef, pitchRef, rollRef, brakingRef, boostingRef }) => {
  const { scene } = useGLTF('./models/car.glb');
  const cloned = useMemo(() => {
    const root = scene.clone(true);
    const pivots: {
      backSpin?: THREE.Group;
      flSteer?: THREE.Group;
      flSpin?: THREE.Group;
      frSteer?: THREE.Group;
      frSpin?: THREE.Group;
    } = {};

    const attachPivot = (obj: THREE.Object3D) => {
      const box = new THREE.Box3().setFromObject(obj);
      const center = new THREE.Vector3();
      box.getCenter(center);
      const parent = obj.parent;
      if (!parent) return null;
      const steerGrp = new THREE.Group();
      steerGrp.position.copy(center);
      const spinGrp = new THREE.Group();
      steerGrp.add(spinGrp);
      parent.add(steerGrp);
      obj.position.sub(center);
      spinGrp.add(obj);
      return { steerGrp, spinGrp };
    };

    const targets: { key: 'back' | 'fl' | 'fr'; obj: THREE.Object3D }[] = [];
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
      if (obj.name.includes('BackWheels')) targets.push({ key: 'back', obj });
      else if (obj.name.includes('FrontLeftWheel')) targets.push({ key: 'fl', obj });
      else if (obj.name.includes('FrontRightWheel')) targets.push({ key: 'fr', obj });
    });

    targets.forEach(({ key, obj }) => {
      const p = attachPivot(obj);
      if (!p) return;
      if (key === 'back') pivots.backSpin = p.spinGrp;
      if (key === 'fl') {
        pivots.flSteer = p.steerGrp;
        pivots.flSpin = p.spinGrp;
      }
      if (key === 'fr') {
        pivots.frSteer = p.steerGrp;
        pivots.frSpin = p.spinGrp;
      }
    });

    root.userData.wheelPivots = pivots;
    return root;
  }, [scene]);
  const chassisRef = useRef<THREE.Group>(null);
  const antennaRef = useRef<THREE.Group>(null);
  const brakeLightRef = useRef<THREE.Mesh>(null);
  const turboGlowRef = useRef<THREE.Mesh>(null);
  const antState = useRef({ rx: 0, rz: 0, vx: 0, vz: 0 });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const spin = speedRef.current * dt * 4.6;
    const steer = steerRef.current * 0.44;
    const pivots = cloned.userData.wheelPivots as
      | {
          backSpin?: THREE.Group;
          flSteer?: THREE.Group;
          flSpin?: THREE.Group;
          frSteer?: THREE.Group;
          frSpin?: THREE.Group;
        }
      | undefined;

    if (pivots) {
      if (pivots.backSpin) pivots.backSpin.rotation.x += spin;
      if (pivots.flSteer) pivots.flSteer.rotation.y = steer;
      if (pivots.flSpin) pivots.flSpin.rotation.x += spin;
      if (pivots.frSteer) pivots.frSteer.rotation.y = steer;
      if (pivots.frSpin) pivots.frSpin.rotation.x += spin;
    }

    if (chassisRef.current) {
      chassisRef.current.rotation.x = THREE.MathUtils.lerp(chassisRef.current.rotation.x, pitchRef.current, 0.16);
      chassisRef.current.rotation.z = THREE.MathUtils.lerp(chassisRef.current.rotation.z, rollRef.current, 0.16);
    }

    // Spring-damper antenna whip (Car.js setAntena)
    const ant = antState.current;
    const targetRx = THREE.MathUtils.clamp(-speedRef.current * 0.085, -0.62, 0.48);
    const targetRz = THREE.MathUtils.clamp(steerRef.current * speedRef.current * 0.075, -0.5, 0.5);
    ant.vx += (targetRx - ant.rx) * 65 * dt;
    ant.vz += (targetRz - ant.rz) * 65 * dt;
    ant.vx *= Math.pow(0.08, dt);
    ant.vz *= Math.pow(0.08, dt);
    ant.rx += ant.vx * dt;
    ant.rz += ant.vz * dt;
    if (antennaRef.current) {
      antennaRef.current.rotation.x = ant.rx;
      antennaRef.current.rotation.z = ant.rz;
    }

    if (brakeLightRef.current) {
      const mat = brakeLightRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = brakingRef.current ? 0.98 : 0.28;
    }
    if (turboGlowRef.current) {
      turboGlowRef.current.visible = boostingRef.current;
      turboGlowRef.current.scale.z = 0.8 + Math.random() * 0.6;
    }
  });

  return (
    <group ref={chassisRef}>
      <primitive object={cloned} scale={0.46} />
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.88, 24]} />
        <meshBasicMaterial color="#050302" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <group ref={antennaRef} position={[0.16, 0.46, -0.58]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.006, 0.012, 0.5, 8]} />
          <meshStandardMaterial color={GOLD_LIGHT} metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.51, 0]}>
          <sphereGeometry args={[0.03, 10, 10]} />
          <meshStandardMaterial color={CYBER_ACCENT} emissive={CYBER_ACCENT} emissiveIntensity={2.2} />
        </mesh>
      </group>
      <mesh ref={brakeLightRef} position={[0, 0.28, -0.86]}>
        <boxGeometry args={[0.54, 0.065, 0.03]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={0.28} />
      </mesh>
      <mesh ref={turboGlowRef} position={[0, 0.16, -1.04]} visible={false}>
        <coneGeometry args={[0.14, 0.55, 10]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.85} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
};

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

    // Replace red Eye lens with a sleek glossy midnight visor & attach joyful ^ ^ eyes onto the Eye bone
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
      // Exact calibrated position flush on front of the dark visor glass (bone space * 100 armature scale)
      eyesMount.position.set(0, -0.00001, 0.00081);

      const eyeMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
      const cheekMat = new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.85 });

      // Two cheerful upward curved ^ ^ happy eye arcs
      [-0.00027, 0.00027].forEach((ex) => {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(0.000175, 0.000052, 10, 24, Math.PI * 0.92),
          eyeMat
        );
        arc.position.set(ex, 0.00004, 0);
        arc.rotation.z = Math.PI * 0.04;
        eyesMount.add(arc);

        // Soft warm joyful cheek dot beneath each happy eye
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.000072, 10, 10), cheekMat);
        cheek.position.set(ex * 1.24, -0.00015, -0.00002);
        cheek.scale.set(1.25, 0.68, 0.4);
        eyesMount.add(cheek);
      });

      // Tiny friendly curved smile arc below center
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
      act.timeScale = activeAnim === 'Run' ? 1.25 : activeAnim === 'Walk' ? 1.15 : 1.0;
      act.reset().fadeIn(0.28).play();
    }
  }, [actions, activeAnim]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (bodyBobRef.current) {
      if (activeAnim === 'Walk') {
        bodyBobRef.current.position.y = Math.abs(Math.sin(t * 7.2)) * 0.045;
        bodyBobRef.current.rotation.z = Math.sin(t * 3.6) * 0.035;
        bodyBobRef.current.rotation.x = 0.06;
      } else if (activeAnim === 'Run') {
        bodyBobRef.current.position.y = Math.abs(Math.sin(t * 10.4)) * 0.08;
        bodyBobRef.current.rotation.z = Math.sin(t * 5.2) * 0.05;
        bodyBobRef.current.rotation.x = 0.14;
      } else {
        bodyBobRef.current.position.y = THREE.MathUtils.lerp(bodyBobRef.current.position.y, 0, 0.12);
        bodyBobRef.current.rotation.z = THREE.MathUtils.lerp(bodyBobRef.current.rotation.z, 0, 0.12);
        bodyBobRef.current.rotation.x = THREE.MathUtils.lerp(bodyBobRef.current.rotation.x, 0, 0.12);
      }
    }

    // Happy natural blink every ~3.4 seconds
    if (happyEyesGroupRef.current) {
      const cycle = t % 3.4;
      const isBlinking = cycle > 3.22;
      happyEyesGroupRef.current.scale.y = THREE.MathUtils.lerp(
        happyEyesGroupRef.current.scale.y,
        isBlinking ? 0.14 : 1.0,
        0.38
      );
    }
  });

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        soundEngine.playClick();
        onInteract?.();
      }}
    >
      <group ref={bodyBobRef}>
        <primitive object={scene} scale={normScale} />
      </group>
    </group>
  );
};

// Interactive Physics Props (NO BRICKS — Bowling Triangle, Giant Cyber Soccer Sphere, Cones)
interface DynamicProp {
  kind: 'pin' | 'ball' | 'giantBall' | 'cone';
  radius: number;
  halfH: number;
  mass: number;
  initPos: [number, number, number];
  initRot: [number, number, number];
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  avx: number;
  avy: number;
  avz: number;
}

function buildPlaygroundProps(): DynamicProp[] {
  const props: DynamicProp[] = [];

  // 1. Cyber Bowling Triangle (10 Pins) + Bowling Ball along the NW avenue
  const pinStartX = -5.4;
  const pinStartZ = -3.4;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col <= row; col++) {
      const x = pinStartX + (col - row * 0.5) * 0.36;
      const z = pinStartZ - row * 0.34;
      props.push({
        kind: 'pin',
        radius: 0.15,
        halfH: 0.25,
        mass: 0.35,
        initPos: [x, 0.25, z],
        initRot: [0, 0, 0],
        x, y: 0.25, z,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        avx: 0, avy: 0, avz: 0,
      });
    }
  }

  props.push({
    kind: 'ball',
    radius: 0.28,
    halfH: 0.28,
    mass: 1.35,
    initPos: [-5.4, 0.28, -1.6],
    initRot: [0, 0, 0],
    x: -5.4, y: 0.28, z: -1.6,
    vx: 0, vy: 0, vz: 0,
    rx: 0, ry: 0, rz: 0,
    avx: 0, avy: 0, avz: 0,
  });

  // 2. Giant Dribbleable Cyber Sphere (Bruno Simon playground soccer ball feel!)
  props.push({
    kind: 'giantBall',
    radius: 0.72,
    halfH: 0.72,
    mass: 0.9,
    initPos: [4.2, 0.72, -1.4],
    initRot: [0, 0, 0],
    x: 4.2, y: 0.72, z: -1.4,
    vx: 0, vy: 0, vz: 0,
    rx: 0, ry: 0, rz: 0,
    avx: 0, avy: 0, avz: 0,
  });

  // 3. 12 Interactive Cyber Traffic Cones lining the crossroads & ramps
  const coneCoords: Array<[number, number]> = [
    [-2.4, 2.2],
    [2.4, 2.2],
    [-4.5, 4.8],
    [-1.8, 4.8],
    [3.0, 4.4],
    [5.6, 4.4],
    [-5.8, -5.8],
    [5.8, -5.8],
    [-2.2, -7.8],
    [2.6, -7.8],
    [-11.2, 0.5],
    [11.2, 0.5],
  ];
  coneCoords.forEach(([cx, cz]) => {
    props.push({
      kind: 'cone',
      radius: 0.17,
      halfH: 0.23,
      mass: 0.28,
      initPos: [cx, 0.23, cz],
      initRot: [0, 0, 0],
      x: cx, y: 0.23, z: cz,
      vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0,
      avx: 0, avy: 0, avz: 0,
    });
  });

  return props;
}

// === ACT V: EXPANSIVE BRUNO SIMON–STYLE INTERACTIVE SANDBOX WORLD (36x32m) ===
export const BrunoRoverWorldChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  controlsRef: React.MutableRefObject<DriveControlState>;
  autopilotTarget: { x: number; z: number } | null;
  activeZoneId: string;
  onZoneEnter: (zoneId: string) => void;
  onAutopilotArrive: () => void;
  onOpenSplineLab: () => void;
  carWorldPosRef: React.MutableRefObject<THREE.Vector3>;
  resetPropsSignal: number;
}> = ({
  scrollRef,
  pointerRef,
  controlsRef,
  autopilotTarget,
  activeZoneId,
  onZoneEnter,
  onAutopilotArrive,
  onOpenSplineLab,
  carWorldPosRef,
  resetPropsSignal,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const carGroupRef = useRef<THREE.Group>(null);
  const fenceMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const borderMatsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);
  const propMeshesRef = useRef<Array<THREE.Mesh | null>>([]);
  const wakeOrbsRef = useRef<Array<THREE.Mesh | null>>([]);
  const skidOrbsRef = useRef<Array<THREE.Mesh | null>>([]);
  const wakeHistory = useRef<Array<{ x: number; y: number; z: number; life: number }>>(
    Array.from({ length: 24 }, () => ({ x: 0, y: 0.1, z: 0.8, life: 0 }))
  );
  const skidHistory = useRef<Array<{ x: number; z: number; rot: number; life: number }>>(
    Array.from({ length: 36 }, () => ({ x: 0, z: 0, rot: 0, life: 0 }))
  );
  const wakeCursor = useRef(0);
  const skidCursor = useRef(0);

  // Arcade drift velocity state (separate vx/vz + heading for genuine Bruno Simon cornering drift!)
  const carState = useRef({
    x: 0,
    y: 0,
    z: 1.4,
    vx: 0,
    vy: 0,
    vz: 0,
    heading: Math.PI,
    forwardSpeed: 0,
    steer: 0,
    grounded: true,
  });

  const speedValRef = useRef(0);
  const steerValRef = useRef(0);
  const pitchValRef = useRef(0);
  const rollValRef = useRef(0);
  const brakingValRef = useRef(false);
  const boostingValRef = useRef(false);
  const lastZoneRef = useRef(activeZoneId);
  const showBeaconsRef = useRef(false);
  const [showBeacons, setShowBeacons] = React.useState(false);

  const propsRef = useRef<DynamicProp[]>(buildPlaygroundProps());

  const resetPlayground = React.useCallback(() => {
    propsRef.current.forEach((p) => {
      [p.x, p.y, p.z] = p.initPos;
      [p.rx, p.ry, p.rz] = p.initRot;
      p.vx = 0; p.vy = 0; p.vz = 0;
      p.avx = 0; p.avy = 0; p.avz = 0;
    });
  }, []);

  useEffect(() => {
    if (resetPropsSignal > 0) {
      resetPlayground();
    }
  }, [resetPropsSignal, resetPlayground]);

  // Bruno Simon 4-corner bilinear gradient floor uniforms
  const floorUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uTopLeft: { value: new THREE.Color('#23120b') },
      uTopRight: { value: new THREE.Color('#131c29') },
      uBottomLeft: { value: new THREE.Color('#2e190d') },
      uBottomRight: { value: new THREE.Color('#1c1421') },
    }),
    []
  );

  // Ground-painted stencil textures (IntroSection + InformationSection)
  const {
    wasdTex,
    turboTex,
    rampTex,
    strikeTex,
    resetTex,
    githubTex,
    linkedinTex,
    glassLabTex,
  } = useMemo(
    () => ({
      wasdTex: createFloorDecalTexture(['W A S D · SHIFT BOOST', 'SPACE TO HOP'], GOLD_LIGHT),
      turboTex: createFloorDecalTexture(['TURBO >>>'], '#38bdf8'),
      rampTex: createFloorDecalTexture(['STUNT RAMP ↗'], '#f97316'),
      strikeTex: createFloorDecalTexture(['CYBER BOWL'], CYBER_ACCENT),
      resetTex: createFloorDecalTexture(['RESET PROPS'], '#4ade80'),
      githubTex: createFloorDecalTexture(['GITHUB ↗'], GOLD_LIGHT),
      linkedinTex: createFloorDecalTexture(['LINKEDIN ↗'], CYBER_ACCENT),
      glassLabTex: createFloorDecalTexture(['SPLINE 3D LAB'], '#f97316'),
    }),
    []
  );

  // Road avenue pavers connecting Crossroads Plaza to all 5 Zones (Tiles.js concept)
  const roadTiles = useMemo(() => {
    const tiles: Array<[number, number, number]> = [];
    const addPath = (x0: number, z0: number, x1: number, z1: number, steps: number) => {
      const ang = Math.atan2(x1 - x0, z1 - z0);
      for (let i = 1; i < steps; i++) {
        const u = i / steps;
        tiles.push([THREE.MathUtils.lerp(x0, x1, u), THREE.MathUtils.lerp(z0, z1, u), ang]);
      }
    };
    DRIVE_ZONES.forEach((z) => addPath(0, 0, z.x, z.z, 7));
    return tiles;
  }, []);

  // Cyber trees / architectural boundary posts around the sprawling arena perimeter
  const worldTrees = useMemo<Array<[number, number, number]>>(
    () => [
      [-13.5, -12.0, 1.1],
      [-14.2, -3.5, 0.95],
      [-13.8, 5.5, 1.05],
      [-12.5, 12.2, 1.15],
      [13.5, -11.5, 1.1],
      [14.2, -2.5, 0.9],
      [13.8, 6.2, 1.0],
      [12.8, 12.0, 1.15],
      [-5.5, -13.5, 1.0],
      [5.5, -13.5, 1.05],
      [-5.5, 12.8, 0.95],
      [5.5, 12.8, 1.0],
    ],
    []
  );

  const lastPadTrigger = useRef<Record<string, number>>({});

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollRef.current;
    const w = chapterWeight(p, 3.5, 3.92, 4.5, 4.92);

    const nextShow = w > 0.5;
    if (nextShow !== showBeaconsRef.current) {
      showBeaconsRef.current = nextShow;
      setShowBeacons(nextShow);
    }

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.68, 1.0, w);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(0, -0.55, 0);
      rootRef.current.rotation.x = pointerRef.current.y * 0.015;
      rootRef.current.rotation.y = pointerRef.current.x * 0.025;
    }

    floorUniforms.uTime.value = t;

    if (w <= 0.02) return;

    const st = carState.current;
    const ctrl = controlsRef.current;
    const manualInput = ctrl.up || ctrl.down || ctrl.left || ctrl.right;
    const isBoosting = Boolean(ctrl.boost && (ctrl.up || manualInput));

    let accelInput = 0;
    if (manualInput) {
      accelInput = (ctrl.up ? 1 : 0) - (ctrl.down ? 0.75 : 0);
      const accelPower = isBoosting ? 18.5 : 12.0;
      const maxSpd = isBoosting ? 9.4 : 6.4;

      // Apply thrust along car's current heading with genuine slip-angle drift!
      const fx = Math.sin(st.heading);
      const fz = Math.cos(st.heading);
      st.vx += fx * accelInput * accelPower * dt;
      st.vz += fz * accelInput * accelPower * dt;

      // Steering turns the chassis proportionally to movement speed
      const steerDir = (ctrl.left ? 1 : 0) - (ctrl.right ? 1 : 0);
      st.steer = THREE.MathUtils.lerp(st.steer, steerDir, 0.22);
      const curForward = st.vx * fx + st.vz * fz;
      const turnDir = curForward >= -0.2 ? 1 : -1;
      if (Math.hypot(st.vx, st.vz) > 0.25) {
        st.heading += steerDir * turnDir * dt * 2.75;
      }

      // Separate lateral friction vs forward rolling drag (gives silky Bruno Simon drift!)
      const rx = Math.cos(st.heading);
      const rz = -Math.sin(st.heading);
      const forwardVel = st.vx * fx + st.vz * fz;
      const lateralVel = st.vx * rx + st.vz * rz;

      const dampedForward = THREE.MathUtils.clamp(forwardVel * Math.pow(0.45, dt), -4.2, maxSpd);
      const lateralGrip = Math.abs(steerDir) > 0.1 && Math.abs(forwardVel) > 3.2 ? 0.04 : 0.008;
      const dampedLateral = lateralVel * Math.pow(lateralGrip, dt);

      st.vx = fx * dampedForward + rx * dampedLateral;
      st.vz = fz * dampedForward + rz * dampedLateral;
      st.forwardSpeed = dampedForward;

      // Leave glowing tire skidmarks during high-speed drift turns
      if (Math.abs(lateralVel) > 0.85 && st.grounded) {
        const sIdx = skidCursor.current % skidHistory.current.length;
        skidCursor.current += 1;
        skidHistory.current[sIdx] = {
          x: st.x - fx * 0.55,
          z: st.z - fz * 0.55,
          rot: st.heading,
          life: 1.0,
        };
      }
    } else if (autopilotTarget) {
      const dx = autopilotTarget.x - st.x;
      const dz = autopilotTarget.z - st.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.45) {
        const desired = Math.atan2(dx, dz);
        let diff = desired - st.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        st.heading += THREE.MathUtils.clamp(diff, -dt * 3.8, dt * 3.8);
        st.steer = THREE.MathUtils.clamp(diff, -1, 1);
        const spd = Math.min(6.2, dist * 1.35);
        st.vx = Math.sin(st.heading) * spd;
        st.vz = Math.cos(st.heading) * spd;
        st.forwardSpeed = spd;
        accelInput = 0.6;
      } else {
        st.vx *= 0.82;
        st.vz *= 0.82;
        st.forwardSpeed *= 0.82;
        st.steer *= 0.8;
        if (Math.hypot(st.vx, st.vz) < 0.12) onAutopilotArrive();
      }
    } else {
      st.vx *= Math.pow(0.08, dt);
      st.vz *= Math.pow(0.08, dt);
      st.forwardSpeed = Math.hypot(st.vx, st.vz);
      st.steer = THREE.MathUtils.lerp(st.steer, 0, 0.12);
    }

    // Spacebar hop impulse
    if (ctrl.hop && st.grounded) {
      st.vy = 4.6;
      st.grounded = false;
      soundEngine.playClick();
    }

    // Integrate wide open-world position (36x32m sandbox)
    st.x = THREE.MathUtils.clamp(st.x + st.vx * dt, -17.2, 17.2);
    st.z = THREE.MathUtils.clamp(st.z + st.vz * dt, -15.2, 15.2);

    // Speed Boost Strip at (0.6, 2.9) kicking forward speed
    if (Math.hypot(st.x - 0.6, st.z - 2.9) < 1.05 && Math.hypot(st.vx, st.vz) > 0.6) {
      st.vx += Math.sin(st.heading) * 14 * dt;
      st.vz += Math.cos(st.heading) * 14 * dt;
    }

    // Double Stunt Jump Ramps at (-3.2, 4.2) and (4.2, 3.2)
    const ramps: Array<[number, number]> = [
      [-3.2, 4.2],
      [4.2, 3.2],
    ];
    let rampSurfaceY = 0;
    let rampSlopePitch = 0;
    for (const [rx, rz] of ramps) {
      if (Math.abs(st.x - rx) < 0.78 && st.z > rz - 0.9 && st.z < rz + 0.9) {
        const rampFrac = THREE.MathUtils.clamp((rz + 0.9 - st.z) / 1.8, 0, 1);
        rampSurfaceY = Math.max(rampSurfaceY, rampFrac * 0.66);
        rampSlopePitch = -0.34;
        if (rampFrac > 0.78 && Math.hypot(st.vx, st.vz) > 2.8 && st.grounded) {
          st.vy = Math.min(6.4, Math.hypot(st.vx, st.vz) * 0.82);
          st.grounded = false;
          soundEngine.playClick();
        }
      }
    }

    if (!st.grounded || st.y > rampSurfaceY + 0.005) {
      st.vy -= 14.5 * dt;
      st.y += st.vy * dt;
      if (st.y <= rampSurfaceY) {
        st.y = rampSurfaceY;
        if (st.vy < -1.5) soundEngine.playImpact(0.75);
        st.vy = 0;
        st.grounded = true;
      }
    } else {
      st.y = rampSurfaceY;
    }

    speedValRef.current = st.forwardSpeed;
    steerValRef.current = st.steer;
    brakingValRef.current = Boolean(ctrl.down || st.forwardSpeed < -0.2);
    boostingValRef.current = isBoosting;
    pitchValRef.current = st.grounded
      ? rampSlopePitch - accelInput * 0.06
      : THREE.MathUtils.clamp(-st.vy * 0.085, -0.36, 0.36);
    rollValRef.current = -st.steer * Math.min(1, Math.hypot(st.vx, st.vz) / 4.5) * 0.11;

    if (carGroupRef.current) {
      carGroupRef.current.position.set(st.x, st.y + 0.02, st.z);
      carGroupRef.current.rotation.y = st.heading;
    }
    carWorldPosRef.current.set(st.x, st.y, st.z);

    // Rigid-body prop collisions & tumbling (bowling pins, giant cyber ball, cones)
    const props = propsRef.current;
    for (let i = 0; i < props.length; i++) {
      const pr = props[i];
      const dx = pr.x - st.x;
      const dz = pr.z - st.z;
      const dist = Math.hypot(dx, dz);
      const hitRadius = pr.radius + 0.62;
      if (dist < hitRadius && st.y < pr.y + 0.75) {
        const nx = dist > 0.001 ? dx / dist : Math.sin(st.heading);
        const nz = dist > 0.001 ? dz / dist : Math.cos(st.heading);
        const carSpd = Math.hypot(st.vx, st.vz);
        const impactSpd = Math.max(2.6, carSpd * 1.35);
        const invMass = 1 / pr.mass;
        pr.vx = nx * impactSpd * invMass * 0.68 + st.vx * 0.6;
        pr.vz = nz * impactSpd * invMass * 0.68 + st.vz * 0.6;
        pr.vy = Math.max(pr.vy, (1.4 + Math.random() * 1.4) * Math.min(1.8, invMass * 0.72));
        pr.avx = (Math.random() - 0.5) * 8.5;
        pr.avy = (Math.random() - 0.5) * 6.5;
        pr.avz = (Math.random() - 0.5) * 8.5;
        pr.x = st.x + nx * (hitRadius + 0.03);
        pr.z = st.z + nz * (hitRadius + 0.03);
        soundEngine.playImpact(Math.min(1, impactSpd * 0.16));
      }

      if (Math.abs(pr.vx) + Math.abs(pr.vz) > 0.45) {
        for (let j = 0; j < props.length; j++) {
          if (i === j) continue;
          const other = props[j];
          const pdx = other.x - pr.x;
          const pdz = other.z - pr.z;
          const pdist = Math.hypot(pdx, pdz);
          const minD = pr.radius + other.radius;
          if (pdist < minD && pdist > 0.0001 && Math.abs(pr.y - other.y) < 0.65) {
            const pnx = pdx / pdist;
            const pnz = pdz / pdist;
            const transfer = (pr.mass / other.mass) * 0.68;
            other.vx += pnx * Math.hypot(pr.vx, pr.vz) * transfer;
            other.vz += pnz * Math.hypot(pr.vx, pr.vz) * transfer;
            other.vy = Math.max(other.vy, 1.35);
            other.avx += (Math.random() - 0.5) * 7;
            other.avz += (Math.random() - 0.5) * 7;
            soundEngine.playImpact(0.45);
          }
        }
      }

      if (pr.y > pr.halfH + 0.002 || Math.abs(pr.vx) + Math.abs(pr.vy) + Math.abs(pr.vz) > 0.02) {
        pr.vy -= 14.0 * dt;
        pr.x = THREE.MathUtils.clamp(pr.x + pr.vx * dt, -17.4, 17.4);
        pr.y += pr.vy * dt;
        pr.z = THREE.MathUtils.clamp(pr.z + pr.vz * dt, -15.4, 15.4);
        pr.rx += pr.avx * dt;
        pr.ry += pr.avy * dt;
        pr.rz += pr.avz * dt;

        if (pr.y <= pr.halfH) {
          pr.y = pr.halfH;
          const bounce = pr.kind === 'giantBall' ? 0.64 : 0.36;
          pr.vy = Math.abs(pr.vy) > 0.8 ? -pr.vy * bounce : 0;
          const drag = pr.kind === 'giantBall' ? 0.25 : 0.07;
          pr.vx *= Math.pow(drag, dt);
          pr.vz *= Math.pow(drag, dt);
          pr.avx *= Math.pow(0.08, dt);
          pr.avy *= Math.pow(0.08, dt);
          pr.avz *= Math.pow(0.08, dt);
        }
      }

      const mesh = propMeshesRef.current[i];
      if (mesh) {
        mesh.position.set(pr.x, pr.y, pr.z);
        mesh.rotation.set(pr.rx, pr.ry, pr.rz);
      }
    }

    // Drive-over Interactive Ground Pads (Reset, Spline Glass Lab, GitHub, LinkedIn)
    const triggerPad = (key: string, x: number, z: number, cb: () => void) => {
      if (Math.hypot(st.x - x, st.z - z) < 0.85 && t - (lastPadTrigger.current[key] || 0) > 2.8) {
        lastPadTrigger.current[key] = t;
        soundEngine.playClick();
        cb();
      }
    };
    triggerPad('reset', 0, -2.6, resetPlayground);
    triggerPad('spline', 0, 6.2, onOpenSplineLab);
    triggerPad('github', -2.8, 6.2, () => window.open(PROFILE.github, '_blank', 'noopener,noreferrer'));
    triggerPad('linkedin', 2.8, 6.2, () => window.open(PROFILE.linkedin, '_blank', 'noopener,noreferrer'));

    // Tire wake trail
    if (Math.hypot(st.vx, st.vz) > 0.5 && st.grounded) {
      const idx = wakeCursor.current % wakeHistory.current.length;
      wakeCursor.current += 1;
      wakeHistory.current[idx] = {
        x: st.x - Math.sin(st.heading) * 0.74 + (Math.random() - 0.5) * 0.24,
        y: st.y + 0.08,
        z: st.z - Math.cos(st.heading) * 0.74 + (Math.random() - 0.5) * 0.24,
        life: 1.0,
      };
    }
    wakeHistory.current.forEach((pt, i) => {
      pt.life = Math.max(0, pt.life - dt * 1.35);
      const m = wakeOrbsRef.current[i];
      if (m) {
        m.position.set(pt.x, pt.y + (1 - pt.life) * 0.2, pt.z);
        m.scale.setScalar(Math.max(0.001, pt.life * (isBoosting ? 1.25 : 0.85)));
        m.visible = pt.life > 0.03;
      }
    });
    skidHistory.current.forEach((sk, i) => {
      sk.life = Math.max(0, sk.life - dt * 0.32);
      const m = skidOrbsRef.current[i];
      if (m) {
        m.position.set(sk.x, 0.014, sk.z);
        m.rotation.set(-Math.PI / 2, 0, sk.rot);
        (m.material as THREE.MeshBasicMaterial).opacity = sk.life * 0.42;
        m.visible = sk.life > 0.02;
      }
    });

    // Zone proximity + Bruno Simon areaFence / areaFloorBorder uniforms
    for (let i = 0; i < DRIVE_ZONES.length; i++) {
      const z = DRIVE_ZONES[i];
      const inZone = Math.hypot(st.x - z.x, st.z - z.z) < 1.65;
      if (inZone && lastZoneRef.current !== z.id) {
        lastZoneRef.current = z.id;
        soundEngine.playClick();
        onZoneEnter(z.id);
      }
      const isActive = activeZoneId === z.id;
      const fMat = fenceMatsRef.current[i];
      if (fMat) {
        fMat.uniforms.uTime.value = t;
        fMat.uniforms.uStrikeAlpha.value = THREE.MathUtils.lerp(
          fMat.uniforms.uStrikeAlpha.value,
          isActive ? 0.36 : 0.14,
          0.1
        );
      }
      const bMat = borderMatsRef.current[i];
      if (bMat) {
        bMat.uniforms.uProgress.value = THREE.MathUtils.lerp(
          bMat.uniforms.uProgress.value,
          isActive ? 1.0 : 0.42,
          0.08
        );
      }
    }
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={1.2} />
      <directionalLight position={[8, 14, 10]} intensity={2.1} color="#fff7eb" castShadow />
      <pointLight position={[-6, 5, 4]} intensity={2.6} color={GOLD_LIGHT} distance={24} />
      <pointLight position={[6, 4, -5]} intensity={2.1} color={CYBER_ACCENT} distance={22} />

      {/* Expansive 76x76 Bruno Simon 4-Corner Bilinear Gradient Shader Floor */}
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[76, 76]} />
        <shaderMaterial
          uniforms={floorUniforms}
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform vec3 uTopLeft;
            uniform vec3 uTopRight;
            uniform vec3 uBottomLeft;
            uniform vec3 uBottomRight;
            varying vec2 vUv;
            void main() {
              vec3 topMix = mix(uTopLeft, uTopRight, vUv.x);
              vec3 botMix = mix(uBottomLeft, uBottomRight, vUv.x);
              vec3 base = mix(botMix, topMix, vUv.y);

              vec2 g = abs(fract(vUv * 56.0 - 0.5) - 0.5) / fwidth(vUv * 56.0);
              float line = 1.0 - min(min(g.x, g.y), 1.0);
              vec3 gridCol = vec3(0.73, 0.54, 0.24);
              float distFade = smoothstep(36.0, 10.0, length(vUv - 0.5) * 76.0);
              vec3 col = mix(base, gridCol, line * 0.2 * distFade);
              gl_FragColor = vec4(col, 1.0);
            }
          `}
        />
      </mesh>

      {/* Road Paver Tiles leading to each Zone (Tiles.js concept) */}
      {roadTiles.map(([tx, tz, tang], i) => (
        <mesh key={i} position={[tx, 0.002, tz]} rotation={[-Math.PI / 2, 0, tang]}>
          <planeGeometry args={[0.92, 1.15]} />
          <meshStandardMaterial color="#1f1712" roughness={0.6} metalness={0.3} />
        </mesh>
      ))}

      {/* Central Crossroads Monument Arch & Name Monoliths */}
      <group position={[0, 0, -4.6]}>
        {[-1.85, 1.85].map((px) => (
          <mesh key={px} position={[px, 0.95, 0]} castShadow>
            <boxGeometry args={[0.35, 1.9, 0.35]} />
            <meshStandardMaterial color="#1d1612" metalness={0.6} roughness={0.3} />
          </mesh>
        ))}
        <mesh position={[0, 1.98, 0]} castShadow>
          <boxGeometry args={[4.4, 0.28, 0.42]} />
          <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.45} metalness={0.75} roughness={0.25} />
        </mesh>
      </group>

      {/* Low-Poly Cyber Perimeter Trees */}
      {worldTrees.map(([tx, tz, ts], i) => (
        <group key={i} position={[tx, 0, tz]} scale={ts}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.16, 0.9, 8]} />
            <meshStandardMaterial color="#2a1d15" roughness={0.7} />
          </mesh>
          <mesh position={[0, 1.25, 0]} castShadow>
            <coneGeometry args={[0.68, 1.35, 7]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? '#1b3b36' : '#2f2218'}
              emissive={i % 2 === 0 ? '#10b981' : GOLD}
              emissiveIntensity={0.18}
              roughness={0.5}
            />
          </mesh>
        </group>
      ))}

      {/* Ground-Painted Decals (Controls, Boost, Ramp, Bowling, Reset, Links) */}
      <mesh position={[0, 0.006, 1.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.3, 1.15]} />
        <meshBasicMaterial map={wasdTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0.6, 0.006, 2.9]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.6, 0.78]} />
        <meshBasicMaterial map={turboTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[-3.2, 0.006, 5.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.65, 0.78]} />
        <meshBasicMaterial map={rampTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[4.2, 0.006, 4.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.65, 0.78]} />
        <meshBasicMaterial map={rampTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[-5.4, 0.006, -0.45]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.65, 0.78]} />
        <meshBasicMaterial map={strikeTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.006, -2.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.6, 0.76]} />
        <meshBasicMaterial map={resetTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[-2.8, 0.006, 6.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.65, 0.8]} />
        <meshBasicMaterial map={githubTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.006, 6.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.75, 0.84]} />
        <meshBasicMaterial map={glassLabTex} transparent depthWrite={false} />
      </mesh>
      <mesh position={[2.8, 0.006, 6.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.65, 0.8]} />
        <meshBasicMaterial map={linkedinTex} transparent depthWrite={false} />
      </mesh>

      {/* Double Interactive Stunt Launch Ramps */}
      {[
        [-3.2, 4.2],
        [4.2, 3.2],
      ].map(([rx, rz], idx) => (
        <group key={idx} position={[rx, 0, rz]}>
          <mesh position={[0, 0.31, -0.05]} rotation={[0.36, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.48, 0.09, 1.88]} />
            <meshStandardMaterial color="#2a1e18" roughness={0.35} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.36, -0.05]} rotation={[0.36, 0, 0]}>
            <boxGeometry args={[1.36, 0.018, 1.82]} />
            <meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={0.85} />
          </mesh>
        </group>
      ))}

      {/* Interactive Physics Playground Props (NO BRICKS: Bowling Pins, Balls, Cones) */}
      {propsRef.current.map((pr, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            propMeshesRef.current[idx] = el;
          }}
          position={pr.initPos}
          rotation={pr.initRot}
          castShadow
        >
          {pr.kind === 'pin' && <cylinderGeometry args={[0.065, 0.12, 0.5, 12]} />}
          {pr.kind === 'ball' && <sphereGeometry args={[0.28, 20, 20]} />}
          {pr.kind === 'giantBall' && <icosahedronGeometry args={[0.72, 2]} />}
          {pr.kind === 'cone' && <coneGeometry args={[0.15, 0.46, 12]} />}

          {pr.kind === 'pin' && (
            <meshStandardMaterial color="#f4efe8" emissive={CYBER_ACCENT} emissiveIntensity={0.25} roughness={0.25} />
          )}
          {pr.kind === 'ball' && (
            <meshStandardMaterial color={GOLD_LIGHT} emissive={GOLD} emissiveIntensity={0.55} metalness={0.85} roughness={0.18} />
          )}
          {pr.kind === 'giantBall' && (
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.35} wireframe={false} roughness={0.3} metalness={0.5} />
          )}
          {pr.kind === 'cone' && (
            <meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={0.45} roughness={0.35} />
          )}
        </mesh>
      ))}

      {/* Skidmarks & Luminous Tire Drift Wake */}
      {skidHistory.current.map((_, i) => (
        <mesh
          key={`sk-${i}`}
          ref={(el) => {
            skidOrbsRef.current[i] = el;
          }}
          visible={false}
        >
          <planeGeometry args={[0.32, 0.52]} />
          <meshBasicMaterial color="#090706" transparent opacity={0.4} depthWrite={false} />
        </mesh>
      ))}
      {wakeHistory.current.map((_, i) => (
        <mesh
          key={`wk-${i}`}
          ref={(el) => {
            wakeOrbsRef.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.08, 8, 8]} />
          <meshBasicMaterial color={GOLD_LIGHT} transparent opacity={0.68} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}

      {/* 5 Interactive Beacon Zones with Bruno Simon AreaFence & AreaFloorBorder Shaders */}
      {DRIVE_ZONES.map((zone, idx) => {
        const isCurrent = activeZoneId === zone.id;
        return (
          <group
            key={zone.id}
            position={[zone.x, 0.01, zone.z]}
            onClick={(e) => {
              e.stopPropagation();
              soundEngine.playClick();
              onZoneEnter(zone.id);
            }}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[1.25, 1.42, 48]} />
              <shaderMaterial
                ref={(el) => {
                  borderMatsRef.current[idx] = el;
                }}
                transparent
                depthWrite={false}
                uniforms={{
                  uColor: { value: new THREE.Color(zone.color) },
                  uAlpha: { value: 0.92 },
                  uProgress: { value: isCurrent ? 1.0 : 0.42 },
                }}
                vertexShader={`
                  varying vec3 vPos;
                  void main() {
                    vPos = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                  }
                `}
                fragmentShader={`
                  #define M_PI 3.14159265359
                  uniform vec3 uColor;
                  uniform float uAlpha;
                  uniform float uProgress;
                  varying vec3 vPos;
                  void main() {
                    float angle = atan(vPos.x, vPos.y);
                    float prog = step(1.0 - abs(angle / M_PI), uProgress);
                    gl_FragColor = vec4(uColor, uAlpha * (0.25 + prog * 0.75));
                  }
                `}
              />
            </mesh>

            <mesh position={[0, 0.42, 0]}>
              <cylinderGeometry args={[1.34, 1.34, 0.84, 36, 1, true]} />
              <shaderMaterial
                ref={(el) => {
                  fenceMatsRef.current[idx] = el;
                }}
                transparent
                depthWrite={false}
                side={THREE.DoubleSide}
                blending={THREE.AdditiveBlending}
                uniforms={{
                  uTime: { value: 0 },
                  uColor: { value: new THREE.Color(zone.color) },
                  uStrikeAlpha: { value: 0.16 },
                  uBorderAlpha: { value: 0.58 },
                }}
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
                  uniform vec3 uColor;
                  uniform float uStrikeAlpha;
                  uniform float uBorderAlpha;
                  varying vec3 vWorldPos;
                  varying vec2 vUv;
                  void main() {
                    float strike = mod((vWorldPos.x + vWorldPos.y + vWorldPos.z - uTime * 1.1) * 2.2, 1.0);
                    strike = step(strike, 0.45) * uStrikeAlpha;
                    float edge = max(step(1.0 - vUv.y, 0.08), step(vUv.y, 0.08)) * uBorderAlpha;
                    gl_FragColor = vec4(uColor, max(strike, edge));
                  }
                `}
              />
            </mesh>

            <mesh position={[0, 0.65, 0]}>
              <octahedronGeometry args={[isCurrent ? 0.24 : 0.15, 0]} />
              <meshStandardMaterial
                color={zone.color}
                emissive={zone.color}
                emissiveIntensity={isCurrent ? 2.2 : 0.95}
              />
            </mesh>

            {showBeacons && (
              <Html position={[0, 1.32, 0]} center distanceFactor={13}>
                <button
                  type="button"
                  className={`drive-beacon-label ${isCurrent ? 'is-active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    soundEngine.playClick();
                    onZoneEnter(zone.id);
                  }}
                >
                  {zone.label}
                </button>
              </Html>
            )}
          </group>
        );
      })}

      {/* Drivable Poly Pizza CC0 Car */}
      <group ref={carGroupRef} position={[0, 0.02, 1.4]}>
        <Suspense
          fallback={
            <mesh position={[0, 0.25, 0]}>
              <boxGeometry args={[0.7, 0.35, 1.3]} />
              <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.25} />
            </mesh>
          }
        >
          <SportsCarGLTF
            speedRef={speedValRef}
            steerRef={steerValRef}
            pitchRef={pitchValRef}
            rollRef={rollValRef}
            brakingRef={brakingValRef}
            boostingRef={boostingValRef}
          />
        </Suspense>
        <pointLight position={[0, 0.48, 0.95]} intensity={2.4} distance={5.6} color="#fff3d1" />
      </group>
    </group>
  );
};

useGLTF.preload('./models/car.glb');
useGLTF.preload('./models/robot.glb');
