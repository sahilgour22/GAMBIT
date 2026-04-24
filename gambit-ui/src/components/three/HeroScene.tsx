import { Suspense, useRef, useMemo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Line } from '@react-three/drei'
import * as THREE from 'three'

// Major financial center coordinates [lat, lon] → 3D sphere projection
const FINANCIAL_CENTERS = [
  { name: 'New York', lat: 40.7128, lon: -74.006, color: '#F5A623' },
  { name: 'London', lat: 51.5074, lon: -0.1278, color: '#00D4B1' },
  { name: 'Tokyo', lat: 35.6762, lon: 139.6503, color: '#F5A623' },
  { name: 'Hong Kong', lat: 22.3193, lon: 114.1694, color: '#00D4B1' },
  { name: 'Frankfurt', lat: 50.1109, lon: 8.6821, color: '#F5A623' },
  { name: 'Singapore', lat: 1.3521, lon: 103.8198, color: '#00D4B1' },
  { name: 'Mumbai', lat: 19.076, lon: 72.8777, color: '#F5A623' },
]

function latLonToVec3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180)
  const theta = (lon + 180) * (Math.PI / 180)
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  )
}

function Globe() {
  const meshRef = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.12
    }
  })

  const nodePositions = FINANCIAL_CENTERS.map((c) => latLonToVec3(c.lat, c.lon, 2.05))

  return (
    <group ref={meshRef}>
      {/* Wireframe globe */}
      <mesh>
        <icosahedronGeometry args={[2, 2]} />
        <meshBasicMaterial color="#F5A623" wireframe opacity={0.08} transparent />
      </mesh>

      {/* Solid inner glow */}
      <mesh>
        <icosahedronGeometry args={[1.96, 2]} />
        <meshBasicMaterial color="#040506" transparent opacity={0.95} />
      </mesh>

      {/* Edge highlight */}
      <mesh>
        <icosahedronGeometry args={[2.0, 1]} />
        <meshBasicMaterial color="#F5A623" wireframe opacity={0.15} transparent />
      </mesh>

      {/* Financial center nodes */}
      {FINANCIAL_CENTERS.map((center, i) => {
        const pos = nodePositions[i]
        return (
          <group key={center.name} position={pos}>
            <mesh>
              <sphereGeometry args={[0.04, 8, 8]} />
              <meshBasicMaterial color={center.color} />
            </mesh>
            {/* Pulse ring */}
            <mesh>
              <ringGeometry args={[0.05, 0.07, 16]} />
              <meshBasicMaterial color={center.color} transparent opacity={0.4} side={THREE.DoubleSide} />
            </mesh>
          </group>
        )
      })}

      {/* Connection lines between nodes */}
      {FINANCIAL_CENTERS.map((_, i) => {
        const next = (i + 1) % FINANCIAL_CENTERS.length
        const p1 = nodePositions[i]
        const p2 = nodePositions[next]
        // Arc midpoint for curved lines
        const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5).normalize().multiplyScalar(2.3)
        const points = []
        for (let t = 0; t <= 1; t += 0.1) {
          const pt = new THREE.Vector3()
          pt.x = (1 - t) * (1 - t) * p1.x + 2 * (1 - t) * t * mid.x + t * t * p2.x
          pt.y = (1 - t) * (1 - t) * p1.y + 2 * (1 - t) * t * mid.y + t * t * p2.y
          pt.z = (1 - t) * (1 - t) * p1.z + 2 * (1 - t) * t * mid.z + t * t * p2.z
          points.push(pt)
        }
        return (
          <Line
            key={`line-${i}`}
            points={points}
            color="#F5A623"
            lineWidth={0.3}
            transparent
            opacity={0.2}
          />
        )
      })}
    </group>
  )
}

function ParticleField() {
  const ref = useRef<THREE.Points>(null)

  const { positions, velocities } = useMemo(() => {
    const count = 800
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const r = 2.5 + Math.random() * 3
      const theta = Math.random() * Math.PI * 2
      const phi = Math.random() * Math.PI
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.cos(phi)
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
      vel[i * 3] = (Math.random() - 0.5) * 0.002
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.002
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.002
    }
    return { positions: pos, velocities: vel }
  }, [])

  useFrame(() => {
    if (!ref.current) return
    const pos = ref.current.geometry.attributes.position.array as Float32Array
    for (let i = 0; i < pos.length; i++) {
      pos[i] += velocities[i]
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]
      const dist = Math.sqrt(x * x + y * y + z * z)
      if (dist > 6 || dist < 2.4) {
        velocities[i * 3] *= -1
        velocities[i * 3 + 1] *= -1
        velocities[i * 3 + 2] *= -1
      }
    }
    ref.current.geometry.attributes.position.needsUpdate = true
  })

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#F5A623" size={0.012} transparent opacity={0.5} sizeAttenuation />
    </points>
  )
}

function FloatingChartPlane({ position, rotation }: { position: [number, number, number]; rotation: [number, number, number] }) {
  const ref = useRef<THREE.Mesh>(null)
  const time = useRef(Math.random() * 100)

  const linePoints = useMemo(() => {
    const pts: [number, number, number][] = []
    for (let i = 0; i <= 20; i++) {
      const x = (i / 20) * 1.4 - 0.7
      const y = Math.sin(i * 0.5) * 0.15 + Math.sin(i * 0.2) * 0.08 - 0.1
      pts.push([x, y, 0.01])
    }
    return pts
  }, [])

  useFrame((_, delta) => {
    if (ref.current) {
      time.current += delta
      ref.current.position.y = position[1] + Math.sin(time.current * 0.5) * 0.1
      ref.current.rotation.z = rotation[2] + Math.sin(time.current * 0.3) * 0.02
    }
  })

  return (
    <mesh ref={ref} position={position} rotation={rotation}>
      <planeGeometry args={[1.5, 0.6]} />
      <meshBasicMaterial color="#111417" transparent opacity={0.7} side={THREE.DoubleSide} />
      <Line points={linePoints} color="#F5A623" lineWidth={1} />
    </mesh>
  )
}

function SceneContent() {
  return (
    <>
      <ambientLight intensity={0.1} />
      <pointLight position={[4, 4, 2]} color="#F5A623" intensity={0.8} />
      <pointLight position={[-4, -3, -2]} color="#00D4B1" intensity={0.5} />

      <Globe />
      <ParticleField />

      <FloatingChartPlane position={[3.2, 0.5, -0.5]} rotation={[0.1, -0.3, 0.15]} />
      <FloatingChartPlane position={[-3.0, -0.3, 0.5]} rotation={[-0.05, 0.4, -0.1]} />
      <FloatingChartPlane position={[1.5, 2.2, -2.0]} rotation={[0.2, 0.1, 0.05]} />

      <OrbitControls
        enableZoom={false}
        enablePan={false}
        autoRotate={false}
        dampingFactor={0.05}
        enableDamping
        minPolarAngle={Math.PI / 4}
        maxPolarAngle={(3 * Math.PI) / 4}
      />
    </>
  )
}

export default function HeroScene() {
  return (
    <div className="absolute inset-0 z-0" style={{ opacity: 0.75 }}>
      <Canvas
        camera={{ position: [0, 0, 6], fov: 55 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: 'transparent' }}
      >
        <Suspense fallback={null}>
          <SceneContent />
        </Suspense>
      </Canvas>
    </div>
  )
}
