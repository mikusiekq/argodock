import { useEffect, useRef } from 'react'
import type { GenieShot } from '../../shared/types'
import { argo } from '../ui/hooks'

const ROWS = 72
const COLUMNS = 10
const DURATION = 520

const VERTEX = `
attribute vec2 a;
uniform vec2 screen;
uniform vec4 box;    // x, y, szerokość, wysokość okna
uniform vec3 icon;   // środek x, y, szerokość ikony
uniform float t;
varying vec2 uv;
float ease(float v) { v = clamp(v, 0.0, 1.0); return v * v * (3.0 - 2.0 * v); }
void main() {
  uv = a;
  // Najpierw dół okna zwęża się w lejek, potem całość zjeżdża przez lejek do ikony.
  float bend = ease(t / 0.45);
  float slide = pow(clamp((t - 0.18) / 0.82, 0.0, 1.0), 1.7);
  float path = icon.y - box.y;
  float y = min(box.y + a.y * box.w + slide * path, max(icon.y, box.y));
  float s = ease((y - box.y) / max(path, 1.0)) * bend;
  float left = mix(box.x, icon.x - icon.z * 0.5, s);
  float right = mix(box.x + box.z, icon.x + icon.z * 0.5, s);
  vec2 p = vec2(mix(left, right, a.x), y) / screen;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}`

const FRAGMENT = `
precision highp float;
uniform sampler2D image;
uniform vec4 crop;
uniform vec4 box;
uniform float radius;
uniform float t;
varying vec2 uv;
void main() {
  vec3 c = texture2D(image, mix(crop.xy, crop.zw, uv)).bgr;
  vec2 q = abs(uv - 0.5) * box.zw - box.zw * 0.5 + radius;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  float alpha = clamp(0.5 - d, 0.0, 1.0) * (1.0 - smoothstep(0.93, 1.0, t));
  gl_FragColor = vec4(c * alpha, alpha);
}`

interface Props {
  /** Środek i szerokość ikony aplikacji w Docku. */
  target: (app: string) => { x: number; y: number; width: number }
  /** Dock ma być widoczny, dopóki okno do niego wpada. */
  busy: (on: boolean) => void
}

export function Genie(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const latest = useRef(props)
  latest.current = props

  useEffect(() => {
    const el = canvas.current!
    const gl = el.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true })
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
    const at = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(program, name)

    const points: number[] = []
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLUMNS; c++) {
        const [x0, x1, y0, y1] = [c / COLUMNS, (c + 1) / COLUMNS, r / ROWS, (r + 1) / ROWS]
        points.push(x0, y0, x1, y0, x0, y1, x1, y0, x1, y1, x0, y1)
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.bindAttribLocation(program, 0, 'a')
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const [key, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
    ]) gl.texParameteri(gl.TEXTURE_2D, key, value)

    let shot: GenieShot | null = null
    let frame = 0

    const stop = (): void => {
      cancelAnimationFrame(frame)
      frame = 0
      gl.clear(gl.COLOR_BUFFER_BIT)
      el.style.display = 'none'
      latest.current.busy(false)
    }

    const offLoad = argo.onGenieLoad((next) => {
      if (frame) stop()
      shot = next
      // Płótno czeka gotowe, żeby pierwsza klatka pojawiła się od razu po kliknięciu.
      const [width, height] = [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio)]
      if (el.width !== width || el.height !== height) {
        el.width = width
        el.height = height
        gl.viewport(0, 0, width, height)
      }
      el.style.display = 'block'
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, next.width, next.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, next.pixels)
    })
    const offPlay = argo.onGeniePlay(({ hwnd, reverse }) => {
      if (!shot || shot.hwnd !== hwnd) return reverse ? argo.genieDone(hwnd) : undefined
      const { rect, crop, app, rounded } = shot
      cancelAnimationFrame(frame)
      gl.uniform2f(at('screen'), innerWidth, innerHeight)
      gl.uniform4f(at('box'), rect.x - screenX, rect.y - screenY, rect.width, rect.height)
      gl.uniform4f(at('crop'), crop[0], crop[1], crop[2], crop[3])
      gl.uniform1f(at('radius'), rounded ? 8 : 0)
      latest.current.busy(true)
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      const duration = reduced ? 1 : DURATION
      let start = 0
      const draw = (now: number): void => {
        start ||= now
        const progress = Math.min(1, (now - start) / duration)
        const icon = latest.current.target(app)
        gl.uniform3f(at('icon'), icon.x, icon.y, icon.width)
        gl.uniform1f(at('t'), reverse ? 1 - progress : progress)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.drawArrays(gl.TRIANGLES, 0, ROWS * COLUMNS * 6)
        if (progress < 1) {
          frame = requestAnimationFrame(draw)
          return
        }
        if (!reverse) return stop()
        // Zdjęcie zostaje jeszcze chwilę, aż pod spodem pojawi się prawdziwe okno.
        argo.genieDone(hwnd)
        const shown = shot
        setTimeout(() => shot === shown && stop(), 110)
      }
      frame = requestAnimationFrame(draw)
    })
    return () => {
      offLoad()
      offPlay()
      cancelAnimationFrame(frame)
    }
  }, [])

  return <canvas ref={canvas} className="genie" aria-hidden />
}
