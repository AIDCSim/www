import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { EnergyStreamSpec } from "./twinPhysics";

interface FlowConduitProps {
  stream: EnergyStreamSpec;
  visible: boolean;
}

const PARTICLE_COUNT = 10;

export function FlowConduit({ stream, visible }: FlowConduitProps) {
  const instancedRef = useRef<THREE.InstancedMesh>(null);
  const progressRef = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpPos = useMemo(() => new THREE.Vector3(), []);

  const curve = useMemo(() => {
    const vecs = stream.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    return new THREE.CatmullRomCurve3(vecs, false, "catmullrom", 0.25);
  }, [stream.points]);

  const tubeGeom = useMemo(() => new THREE.TubeGeometry(curve, 36, 0.11, 8, false), [curve]);
  const sphereGeom = useMemo(() => new THREE.SphereGeometry(0.22, 10, 10), []);

  useEffect(() => {
    return () => {
      tubeGeom.dispose();
      sphereGeom.dispose();
    };
  }, [tubeGeom, sphereGeom]);

  useFrame((_, delta) => {
    if (!visible || !stream.active || !instancedRef.current) return;
    const speed = 0.22 + Math.min(stream.magnitudeMw / 18, 0.85);
    progressRef.current = (progressRef.current + delta * speed) % 1;

    const scale = 0.72 + Math.min(stream.magnitudeMw / 25, 0.65);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      let u = (i / PARTICLE_COUNT + progressRef.current) % 1;
      if (stream.reverse) u = 1 - u;
      curve.getPointAt(u, tmpPos);
      dummy.position.copy(tmpPos);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      instancedRef.current.setMatrixAt(i, dummy.matrix);
    }
    instancedRef.current.instanceMatrix.needsUpdate = true;
  });

  if (!visible || !stream.active) return null;

  return (
    <group>
      <mesh geometry={tubeGeom}>
        <meshStandardMaterial
          color={stream.color}
          emissive={stream.color}
          emissiveIntensity={0.65}
          transparent
          opacity={0.42}
          roughness={0.3}
        />
      </mesh>
      <instancedMesh ref={instancedRef} args={[sphereGeom, undefined, PARTICLE_COUNT]}>
        <meshStandardMaterial
          color="#ffffff"
          emissive={stream.color}
          emissiveIntensity={2.1}
          roughness={0.15}
        />
      </instancedMesh>
    </group>
  );
}
