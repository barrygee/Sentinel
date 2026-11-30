/**
 * The Moon: a sphere at its real place and true scale (its real distance and
 * size in globe units), lit by the same sun direction as Earth's day/night
 * shading so it shows its real phase. At true scale it is about half a degree
 * across, as in the sky, and sits above the top of the screen whenever the
 * view looks down from high latitudes: tilt the globe towards the equator to
 * see it go by.
 */
import { Mesh, ShaderMaterial, SphereGeometry } from 'three'
import type { SunDirectionUniform } from './dayNightMaterial'
import { GLOBE_RADIUS, latLonToVector, sublunarPoint } from './geo'
import { EARTH_RADIUS_KM } from './globeSatellite'

/** The Moon's mean radius in km. */
const MOON_RADIUS_KM = 1737.4

/** Globe units per km: the scale the satellites are drawn at too. */
const UNITS_PER_KM = GLOBE_RADIUS / EARTH_RADIUS_KM

const VERTEX_SHADER = /* glsl */ `
varying vec3 vNormalDirection;
void main() {
  // The mesh is only ever moved, never turned, so its own normal is the scene's.
  vNormalDirection = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

// A grey-white disc, bright on the sunlit side with a slightly soft
// terminator, and a faint earthshine so the dark side of a crescent isn't
// pure black against the stars.
const FRAGMENT_SHADER = /* glsl */ `
uniform vec3 sunDirection;
varying vec3 vNormalDirection;
void main() {
  float sunHeight = dot(normalize(vNormalDirection), sunDirection);
  float light = smoothstep(-0.03, 0.12, sunHeight) * (0.55 + 0.45 * max(sunHeight, 0.0));
  vec3 colour = vec3(0.80, 0.79, 0.76) * max(light, 0.035);
  gl_FragColor = vec4(colour, 1.0);
  #include <colorspace_fragment>
}
`

/**
 * The Moon mesh; place it with {@link placeMoon}.
 *
 * @param sunDirection the shared sun uniform Earth's layers are shaded by.
 */
export function createMoon(sunDirection: SunDirectionUniform): Mesh {
  return new Mesh(
    new SphereGeometry(MOON_RADIUS_KM * UNITS_PER_KM, 48, 24),
    new ShaderMaterial({
      uniforms: { sunDirection },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
    }),
  )
}

/** Moves the Moon to where it is at `date`, in the globe's Earth-fixed frame. */
export function placeMoon(moon: Mesh, date: Date): void {
  const position = sublunarPoint(date)
  latLonToVector(
    position.lat,
    position.lon,
    position.distanceKm * UNITS_PER_KM - GLOBE_RADIUS,
    moon.position,
  )
}
