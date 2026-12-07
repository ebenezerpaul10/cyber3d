import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { soundEngine } from '../utils/soundEngine';

export interface DriveZone {
  id: string;
  label: string;
  sub: string;
  x: number;
  z: number;
  color: string;
}

export const DRIVE_ZONES: DriveZone[] = [
  { id: 'Network & Recon', label: '01 RECON ZONE', sub: 'Nmap · Wireshark · tshark', x: -3.2, z: -2.4, color: '#38bdf8' },
  { id: 'SOC, Blue Team & DFIR', label: '02 SOC / DFIR', sub: 'Splunk · Wazuh · Volatility', x: 0.2, z: -3.1, color: '#b98a3d' },
  { id: 'Offensive & Web AppSec', label: '03 APPSEC LAB', sub: 'Burp · FFUF · SQLMap', x: 3.3, z: -2.0, color: '#f97316' },
  { id: 'Systems & Scripting', label: '04 OS & CODE', sub: 'Kali Hyprland · Python · C++', x: -2.8, z: 2.3, color: '#4ade80' },
  { id: 'Core Dump Field Notes', label: '05 CORE DUMP', sub: 'PCAP & Triage Playbooks', x: 2.8, z: 2.3, color: '#dec89f' },
];

export interface DriveControlState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

const GOLD = '#b98a3d';
const GOLD_LIGHT = '#dec89f';

function chapterWeight(p: number, inStart: number, inEnd: number, outStart: number, outEnd: number): number {
  const enter = THREE.MathUtils.smoothstep(p, inStart, inEnd);
  const exit = 1 - THREE.MathUtils.smoothstep(p, outStart, outEnd);
  return Math.min(enter, exit);
}

// === POLY PIZZA CC0 SPORTS CAR (car.glb by Quaternius) WITH WHEEL SPIN & STEERING ===
const SportsCarGLTF: React.FC<{ speedRef: React.MutableRefObject<number>; steerRef: React.MutableRefObject<number> }> = ({
  speedRef,
  steerRef,
}) => {
  const { scene } = useGLTF('./models/car.glb');
  const cloned = useMemo(() => scene.clone(true), [scene]);
  const wheelsRef = useRef<{ back?: THREE.Object3D; fl?: THREE.Object3D; fr?: THREE.Object3D }>({});

  useEffect(() => {
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
      if (obj.name.includes('BackWheels')) wheelsRef.current.back = obj;
      if (obj.name.includes('FrontLeftWheel')) wheelsRef.current.fl = obj;
      if (obj.name.includes('FrontRightWheel')) wheelsRef.current.fr = obj;
    });
  }, [cloned]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const spin = speedRef.current * dt * 4.2;
    const steer = steerRef.current * 0.42;
    if (wheelsRef.current.back) wheelsRef.current.back.rotation.x += spin;
    if (wheelsRef.current.fl) {
      wheelsRef.current.fl.rotation.y = steer;
      wheelsRef.current.fl.rotation.x += spin;
    }
    if (wheelsRef.current.fr) {
      wheelsRef.current.fr.rotation.y = steer;
      wheelsRef.current.fr.rotation.x += spin;
    }
  });

  return <primitive object={cloned} scale={0.44} />;
};

export type RobotGait = 'Walk' | 'Run' | 'Jump' | 'Idle';

// === POLY PIZZA CC0 ANIMATED RIGGED ROBOT (robot.glb by Quaternius) ===
export const AnimatedRobotMascot: React.FC<{
  activeAnim: RobotGait;
  onInteract?: () => void;
}> = ({ activeAnim, onInteract }) => {
  const { scene, animations } = useGLTF('./models/robot.glb');
  const groupRef = useRef<THREE.Group>(null);
  const bodyBobRef = useRef<THREE.Group>(null);
  const { actions } = useAnimations(animations, groupRef);
  const [normScale, setNormScale] = React.useState(1);

  useEffect(() => {
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    setNormScale(2.15 / maxDim);
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
      }
    });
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
    if (!bodyBobRef.current) return;
    const t = clock.getElapsedTime();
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

// === ACT V: BRUNO SIMON-INSPIRED DRIVABLE 3D CYBER ARENA ===
export const BrunoRoverWorldChapter3D: React.FC<{
  scrollRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  controlsRef: React.MutableRefObject<DriveControlState>;
  autopilotTarget: { x: number; z: number } | null;
  activeZoneId: string;
  onZoneEnter: (zoneId: string) => void;
  onAutopilotArrive: () => void;
}> = ({
  scrollRef,
  pointerRef,
  controlsRef,
  autopilotTarget,
  activeZoneId,
  onZoneEnter,
  onAutopilotArrive,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const carGroupRef = useRef<THREE.Group>(null);
  const ringsRef = useRef<Array<THREE.Mesh | null>>([]);
  const wakeOrbsRef = useRef<Array<THREE.Mesh | null>>([]);
  const wakeHistory = useRef<Array<{ x: number; z: number; life: number }>>(
    Array.from({ length: 18 }, () => ({ x: 0, z: 0.6, life: 0 }))
  );
  const wakeCursor = useRef(0);
  const carState = useRef({ x: 0, z: 0.6, heading: Math.PI, speed: 0, steer: 0 });
  const speedValRef = useRef(0);
  const steerValRef = useRef(0);
  const lastZoneRef = useRef(activeZoneId);
  const showBeaconsRef = useRef(false);
  const [showBeacons, setShowBeacons] = React.useState(false);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const p = scrollRef.current;
    const w = chapterWeight(p, 3.65, 3.96, 4.55, 4.82);

    const nextShow = w > 0.55;
    if (nextShow !== showBeaconsRef.current) {
      showBeaconsRef.current = nextShow;
      setShowBeacons(nextShow);
    }

    if (rootRef.current) {
      rootRef.current.visible = w > 0.01;
      const sc = THREE.MathUtils.lerp(0.65, 1.0, w);
      rootRef.current.scale.setScalar(sc);
      rootRef.current.position.set(1.55, -0.55, 0);
      rootRef.current.rotation.x = 0.08 + pointerRef.current.y * 0.04;
      rootRef.current.rotation.y = -0.22 + pointerRef.current.x * 0.08;
    }

    if (w <= 0.02) return;

    const st = carState.current;
    const ctrl = controlsRef.current;
    const manualInput = ctrl.up || ctrl.down || ctrl.left || ctrl.right;

    if (manualInput) {
      const accel = (ctrl.up ? 1 : 0) - (ctrl.down ? 0.75 : 0);
      st.speed = THREE.MathUtils.clamp(st.speed + accel * dt * 7.5, -3.2, 5.2);
      const steerDir = (ctrl.left ? 1 : 0) - (ctrl.right ? 1 : 0);
      st.steer = THREE.MathUtils.lerp(st.steer, steerDir, 0.18);
      if (Math.abs(st.speed) > 0.15) {
        st.heading += steerDir * Math.sign(st.speed) * dt * 2.4;
      }
      st.speed *= Math.pow(0.22, dt);
    } else if (autopilotTarget) {
      const dx = autopilotTarget.x - st.x;
      const dz = autopilotTarget.z - st.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.35) {
        const desired = Math.atan2(dx, dz);
        let diff = desired - st.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        st.heading += THREE.MathUtils.clamp(diff, -dt * 3.4, dt * 3.4);
        st.steer = THREE.MathUtils.clamp(diff, -1, 1);
        st.speed = THREE.MathUtils.lerp(st.speed, Math.min(4.2, dist * 1.4), 0.12);
      } else {
        st.speed *= 0.82;
        st.steer *= 0.8;
        if (Math.abs(st.speed) < 0.08) onAutopilotArrive();
      }
    } else {
      st.speed *= Math.pow(0.08, dt);
      st.steer = THREE.MathUtils.lerp(st.steer, 0, 0.12);
    }

    st.x = THREE.MathUtils.clamp(st.x + Math.sin(st.heading) * st.speed * dt, -4.3, 4.3);
    st.z = THREE.MathUtils.clamp(st.z + Math.cos(st.heading) * st.speed * dt, -4.1, 3.9);

    speedValRef.current = st.speed;
    steerValRef.current = st.steer;

    if (carGroupRef.current) {
      carGroupRef.current.position.set(st.x, 0.02, st.z);
      carGroupRef.current.rotation.y = st.heading;
    }

    // Spawn luminous tire-wake embers when driving
    if (Math.abs(st.speed) > 0.45) {
      const idx = wakeCursor.current % wakeHistory.current.length;
      wakeCursor.current += 1;
      wakeHistory.current[idx] = {
        x: st.x - Math.sin(st.heading) * 0.72 + (Math.random() - 0.5) * 0.25,
        z: st.z - Math.cos(st.heading) * 0.72 + (Math.random() - 0.5) * 0.25,
        life: 1.0,
      };
    }
    wakeHistory.current.forEach((pt, i) => {
      pt.life = Math.max(0, pt.life - dt * 1.5);
      const m = wakeOrbsRef.current[i];
      if (m) {
        m.position.set(pt.x, 0.09 + (1 - pt.life) * 0.18, pt.z);
        m.scale.setScalar(Math.max(0.001, pt.life * 0.85));
        m.visible = pt.life > 0.03;
      }
    });

    // Zone proximity check
    for (const z of DRIVE_ZONES) {
      if (Math.hypot(st.x - z.x, st.z - z.z) < 1.15) {
        if (lastZoneRef.current !== z.id) {
          lastZoneRef.current = z.id;
          soundEngine.playClick();
          onZoneEnter(z.id);
        }
        break;
      }
    }

    ringsRef.current.forEach((ring, idx) => {
      if (!ring) return;
      ring.rotation.z = t * (idx % 2 === 0 ? 0.55 : -0.45);
    });
  });

  return (
    <group ref={rootRef}>
      <ambientLight intensity={1.15} />
      <directionalLight position={[5, 9, 6]} intensity={1.9} color="#fff7eb" castShadow />
      <pointLight position={[-3, 3, 2]} intensity={2.6} color={GOLD_LIGHT} />
      <pointLight position={[3, 2, -2]} intensity={1.8} color="#38bdf8" />

      {/* Surreal Wide Desert-Grid Expanse fading smoothly into fog */}
      <mesh position={[0, -0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[28, 28]} />
        <meshStandardMaterial color="#120d0b" roughness={0.68} metalness={0.22} />
      </mesh>
      <gridHelper args={[24, 44, GOLD, '#251d17']} position={[0, 0.01, 0]} />

      {/* Subtle Arena Boundary Hairline Frame */}
      <mesh position={[0, 0.04, -4.45]}>
        <boxGeometry args={[9.2, 0.06, 0.04]} />
        <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[0, 0.04, 4.45]}>
        <boxGeometry args={[9.2, 0.06, 0.04]} />
        <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.8} />
      </mesh>

      {/* Luminous Tire Drift Trail */}
      {wakeHistory.current.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            wakeOrbsRef.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.075, 8, 8]} />
          <meshBasicMaterial color={GOLD_LIGHT} transparent opacity={0.65} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}

      {/* 5 Interactive Beacon Zones + Vertical Light Beams */}
      {DRIVE_ZONES.map((zone, idx) => {
        const isCurrent = activeZoneId === zone.id;
        return (
          <group
            key={zone.id}
            position={[zone.x, 0.02, zone.z]}
            onClick={(e) => {
              e.stopPropagation();
              soundEngine.playClick();
              onZoneEnter(zone.id);
            }}
          >
            <mesh
              ref={(el) => {
                ringsRef.current[idx] = el;
              }}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <ringGeometry args={[0.72, isCurrent ? 0.98 : 0.86, 36]} />
              <meshBasicMaterial color={zone.color} transparent opacity={isCurrent ? 0.94 : 0.48} side={THREE.DoubleSide} />
            </mesh>
            {/* Vertical Surreal Holographic Pillar */}
            <mesh position={[0, 1.45, 0]}>
              <cylinderGeometry args={[0.04, isCurrent ? 0.42 : 0.25, 2.9, 20, 1, true]} />
              <meshBasicMaterial
                color={zone.color}
                transparent
                opacity={isCurrent ? 0.16 : 0.06}
                side={THREE.DoubleSide}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
            <mesh position={[0, 0.48, 0]}>
              <octahedronGeometry args={[isCurrent ? 0.2 : 0.13, 0]} />
              <meshStandardMaterial
                color={zone.color}
                emissive={zone.color}
                emissiveIntensity={isCurrent ? 2.1 : 0.9}
              />
            </mesh>
            {showBeacons && (
              <Html position={[0, 1.05, 0]} center distanceFactor={11}>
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
      <group ref={carGroupRef} position={[0, 0.02, 0.6]}>
        <Suspense
          fallback={
            <mesh position={[0, 0.25, 0]}>
              <boxGeometry args={[0.7, 0.35, 1.3]} />
              <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.25} />
            </mesh>
          }
        >
          <SportsCarGLTF speedRef={speedValRef} steerRef={steerValRef} />
        </Suspense>
        <pointLight position={[0, 0.45, 0.9]} intensity={2.1} distance={4.5} color="#fff3d1" />
      </group>
    </group>
  );
};

useGLTF.preload('./models/car.glb');
useGLTF.preload('./models/robot.glb');
