import { Suspense, useRef, useMemo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

interface ParticleSystemProps {
  direction: 'up' | 'down' | 'neutral'
  speed: number
}

function Particles({ direction, speed }: ParticleSystemProps) {
  const ref = useRef<THREE.Points>(null)
  const count = 300

  const { positions, velocities, sizes } = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    const sz = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 8
      pos[i * 3 + 1] = (Math.random() - 0.5) * 4
      pos[i * 3 + 2] = (Math.random() - 0.5) * 2
      const baseSpeed = 0.01 + Math.random() * 0.02
      vel[i * 3] = (Math.random() - 0.5) * 0.005
      vel[i * 3 + 1] = direction === 'up' ? baseSpeed : direction === 'down' ? -baseSpeed : (Math.random() - 0.5) * 0.005
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.002
      sz[i] = Math.random() * 3 + 1
    }
    return { positions: pos, velocities: vel, sizes: sz }
  }, [direction])

  const color = direction === 'up' ? '#00B386' : direction === 'down' ? '#FF4560' : '#F5A623'

  useFrame(() => {
    if (!ref.current) return
    const pos = ref.current.geometry.attributes.position.array as Float32Array
    for (let i = 0; i < count; i++) {
      pos[i * 3] += velocities[i * 3]
      pos[i * 3 + 1] += velocities[i * 3 + 1] * speed
      pos[i * 3 + 2] += velocities[i * 3 + 2]

      // Wrap vertically
      if (direction === 'up' && pos[i * 3 + 1] > 3) pos[i * 3 + 1] = -3
      if (direction === 'down' && pos[i * 3 + 1] < -3) pos[i * 3 + 1] = 3
    }
    ref.current.geometry.attributes.position.needsUpdate = true
  })

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-size" args={[sizes, 1]} />
      </bufferGeometry>
      <pointsMaterial color={color} size={0.015} transparent opacity={0.5} sizeAttenuation />
    </points>
  )
}

interface PriceParticlesProps {
  changePercent: number
  height?: number
}

export default function PriceParticles({ changePercent, height = 200 }: PriceParticlesProps) {
  const direction = changePercent > 0.5 ? 'up' : changePercent < -0.5 ? 'down' : 'neutral'
  const speed = Math.min(Math.abs(changePercent) / 5 + 0.5, 3)

  return (
    <div className="absolute inset-0 pointer-events-none" style={{ height }}>
      <Canvas
        camera={{ position: [0, 0, 5], fov: 60 }}
        gl={{ antialias: false, alpha: true }}
        style={{ background: 'transparent' }}
      >
        <Suspense fallback={null}>
          <Particles direction={direction} speed={speed} />
        </Suspense>
      </Canvas>
    </div>
  )
}
