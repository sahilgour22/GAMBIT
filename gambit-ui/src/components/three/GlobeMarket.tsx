import { Suspense, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'

const REGIONS = [
  { name: 'Americas', lat: 40.7, lon: -74.0, marketKey: 'us' },
  { name: 'Europe', lat: 51.5, lon: -0.1, marketKey: 'eu' },
  { name: 'Asia', lat: 35.7, lon: 139.7, marketKey: 'asia' },
  { name: 'Hong Kong', lat: 22.3, lon: 114.2, marketKey: 'hk' },
  { name: 'Australia', lat: -33.9, lon: 151.2, marketKey: 'au' },
]

function latLonToVec3(lat: number, lon: number, r: number) {
  const phi = (90 - lat) * (Math.PI / 180)
  const theta = (lon + 180) * (Math.PI / 180)
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta)
  )
}

function GlobeScene({ performance }: { performance: number[] }) {
  const globeRef = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    if (globeRef.current) globeRef.current.rotation.y += delta * 0.1
  })

  return (
    <group ref={globeRef}>
      <mesh>
        <icosahedronGeometry args={[1.5, 2]} />
        <meshBasicMaterial color="#F5A623" wireframe transparent opacity={0.1} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[1.46, 2]} />
        <meshBasicMaterial color="#040506" transparent opacity={0.9} />
      </mesh>

      {REGIONS.map((region, i) => {
        const pos = latLonToVec3(region.lat, region.lon, 1.55)
        const isPositive = performance[i] >= 0
        const color = isPositive ? '#00B386' : '#FF4560'
        return (
          <group key={region.name} position={pos}>
            <mesh>
              <sphereGeometry args={[0.04, 8, 8]} />
              <meshBasicMaterial color={color} />
            </mesh>
            <mesh scale={[1.5 + Math.abs(performance[i]) * 0.3, 1.5 + Math.abs(performance[i]) * 0.3, 1]}>
              <ringGeometry args={[0.05, 0.07, 16]} />
              <meshBasicMaterial color={color} transparent opacity={0.35} side={THREE.DoubleSide} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

interface GlobeMarketProps {
  performance?: number[]
  size?: number
}

export default function GlobeMarket({ performance = [1.2, -0.5, 0.8, 1.5, -0.3], size = 320 }: GlobeMarketProps) {
  return (
    <div style={{ width: size, height: size }}>
      <Canvas
        camera={{ position: [0, 0, 4], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: 'transparent' }}
      >
        <Suspense fallback={null}>
          <ambientLight intensity={0.15} />
          <pointLight position={[3, 3, 2]} color="#F5A623" intensity={0.6} />
          <pointLight position={[-3, -2, -1]} color="#00D4B1" intensity={0.3} />
          <GlobeScene performance={performance} />
          <OrbitControls
            enableZoom={false}
            enablePan={false}
            dampingFactor={0.1}
            enableDamping
            autoRotate
            autoRotateSpeed={0.5}
          />
        </Suspense>
      </Canvas>
    </div>
  )
}
