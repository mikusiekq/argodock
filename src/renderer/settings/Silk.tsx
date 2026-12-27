import { useEffect, useRef } from 'react'

const VERTEX = 'attribute vec2 a; varying vec2 uv; void main() { uv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }'

const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform float t;
uniform float aspect;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float glow(vec2 p, vec2 center, vec2 size) { vec2 d = (p - center) / size; return exp(-dot(d, d)); }
void main() {
  // Lekkie wygięcie płaszczyzny zamienia okrągłe poświaty w miękkie fałdy materiału.
  vec2 p = uv;
  p += 0.085 * vec2(sin(p.y * 4.2 + t * 1.3), cos(p.x * 3.6 - t));
  p += 0.045 * vec2(sin(p.y * 7.5 - t * 1.1 + 2.0), cos(p.x * 6.4 * aspect * 0.6 + t * 1.4));
  // Trzy duże światła krążą wokół swoich miejsc: z prawej, od góry i słabsze z lewej na dole.
  float right = glow(p, vec2(0.98 + 0.06 * sin(t * 0.9), 0.54 + 0.16 * cos(t * 0.7)), vec2(0.40, 0.46));
  float top = glow(p, vec2(0.60 + 0.13 * cos(t * 0.6), 1.02 + 0.05 * sin(t * 0.8)), vec2(0.38, 0.42));
  float low = glow(p, vec2(0.22 + 0.12 * sin(t * 0.5 + 1.0), 0.02 + 0.08 * cos(t * 0.6)), vec2(0.42, 0.46));
  // Ciemna fałda po skosie oddziela światła, dzięki niej tło ma głębię.
  float crease = glow(vec2(p.x * 0.8 + p.y * 0.6, 0.0), vec2(0.62 + 0.08 * sin(t * 0.7 + 0.6), 0.0), vec2(0.13, 1.0));
  vec3 c = vec3(0.040, 0.010, 0.095);
  c += vec3(0.200, 0.034, 0.560) * right;
  c += vec3(0.150, 0.040, 0.400) * top;
  c += vec3(0.105, 0.012, 0.235) * low;
  c *= 1.0 - 0.42 * crease;
  // Drobny szum rozbija pasy, które widać na ciemnych przejściach.
  c += (hash(gl_FragCoord.xy + fract(t)) - 0.5) / 160.0;
  gl_FragColor = vec4(c, 1.0);
}`

/** Powoli falujące, fioletowo-czarne tło okna. */
export function Silk() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current!
    const gl = el.getContext('webgl', { antialias: false, alpha: false })
    if (!gl) return
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const a = gl.getAttribLocation(program, 'a')
    gl.enableVertexAttribArray(a)
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
    el.width = innerWidth
    el.height = innerHeight
    gl.viewport(0, 0, el.width, el.height)
    gl.uniform1f(gl.getUniformLocation(program, 'aspect'), innerWidth / innerHeight)
    const time = gl.getUniformLocation(program, 't')

    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const origin = performance.now()
    let frame = 0
    let last = 0
    const draw = (now: number): void => {
      if (!still) frame = requestAnimationFrame(draw)
      // Ruch jest powolny, więc 30 klatek wystarcza, a okno mniej obciąża komputer.
      if (now - last < 31) return
      last = now
      gl.uniform1f(time, 2.4 + (now - origin) * 0.00016)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [])
  return <canvas ref={canvas} className="silk" aria-hidden />
}
