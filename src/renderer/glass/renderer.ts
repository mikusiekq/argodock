/**
 * Liquid Glass. Pobiera żywy obraz ekranu spod okna i załamuje go na krawędziach tafli.
 * Rysuje tylko wtedy, gdy zmienił się obraz pod spodem albo geometria, więc w spoczynku nic nie kosztuje.
 */

export interface GlassStyle {
  radius: number
  /** Promień rozmycia w pikselach. */
  blur: number
  /** Szerokość wypukłej krawędzi, na której obraz się zagina. */
  edge: number
  /** Siła zagięcia obrazu, w pikselach. */
  bend: number
  /** Kolor i krycie zabarwienia, składowe 0..1. */
  tint: [number, number, number, number]
  /** Jasność odbłysku na krawędzi. */
  rim: number
  /** O ile tafla wychodzi poza ekran w górę i na boki, żeby nie było tam widać krawędzi. */
  bleed?: number
}

interface Surface {
  el: HTMLElement
  style: GlassStyle
}

const VERTEX = `#version 300 es
uniform vec2 uRes;
uniform vec4 uQuad;
out vec2 vPos;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vPos = uQuad.xy + corner * uQuad.zw;
  vec2 clip = vPos / uRes * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vPos;
out vec4 color;
uniform sampler2D uTex;
uniform vec4 uRect;
uniform vec4 uMap;
uniform vec4 uTint;
uniform float uRadius, uBlur, uEdge, uBend, uRim, uAlpha, uDpr, uTexel;

float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec3 blurred(vec2 at) {
  float lod = max(0.0, log2(max(uBlur, 0.01) * uTexel * 0.55));
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 14; i++) {
    float f = (float(i) + 0.5) / 14.0;
    float a = float(i) * 2.39996;
    vec2 o = vec2(cos(a), sin(a)) * sqrt(f) * uBlur;
    vec2 uv = clamp((at + o) * uMap.xy + uMap.zw, 0.001, 0.999);
    sum += textureLod(uTex, uv, lod).rgb;
  }
  return sum / 14.0;
}

void main() {
  vec2 half_ = uRect.zw * 0.5;
  vec2 p = vPos - uRect.xy - half_;
  float r = min(uRadius, min(half_.x, half_.y));
  float d = box(p, half_, r);
  float mask = clamp(0.5 - d * uDpr, 0.0, 1.0);
  if (mask <= 0.0) discard;

  // Normalna z miękkiego pola odległości, żeby na przekątnych nie było widać załamań.
  float rn = min(half_.x, half_.y);
  vec2 e = vec2(0.75, 0.0);
  float rs = max(r, min(rn, uEdge * 1.4));
  vec2 n = vec2(box(p + e.xy, half_, rs) - box(p - e.xy, half_, rs),
                box(p + e.yx, half_, rs) - box(p - e.yx, half_, rs));
  n = length(n) > 0.0001 ? normalize(n) : vec2(0.0);

  float depth = -d;
  float t = clamp(1.0 - depth / uEdge, 0.0, 1.0);
  float lens = 1.0 - sqrt(max(0.0, 1.0 - t * t));
  vec2 shift = -n * lens * uBend;

  vec3 c = blurred(vPos + shift);
  if (lens > 0.02) {
    // Lekkie rozszczepienie barw, tylko tam, gdzie szkło jest zakrzywione.
    c.r = blurred(vPos + shift * 1.10).r;
    c.b = blurred(vPos + shift * 0.90).b;
  }

  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(luma), c, 1.45);
  c = mix(c, uTint.rgb, uTint.a);

  vec2 light = normalize(vec2(-0.55, -0.84));
  float facing = dot(n, light);
  float line = 1.0 - smoothstep(0.35, 1.6, depth);
  float glow = pow(t, 3.0);
  float lit = max(facing, 0.0) + max(-facing, 0.0) * 0.55;
  c += uRim * (line * (0.16 + 0.62 * lit * lit) + glow * 0.10 * lit);
  c -= uRim * glow * 0.05 * (1.0 - lit);

  float a = mask * uAlpha;
  color = vec4(clamp(c, 0.0, 1.0) * a, a);
}`

export class GlassRenderer {
  private gl: WebGL2RenderingContext
  private program!: WebGLProgram
  private uniforms: Record<string, WebGLUniformLocation | null> = {}
  private texture!: WebGLTexture
  private surfaces: Surface[] = []
  private stream: MediaStream | null = null
  private generation = 0
  private frame = 0
  private liveUntil = 0
  private map: [number, number, number, number] = [1, 1, 0, 0]
  private texelsPerPx = 1
  private probe = document.createElement('canvas')
  private probedAt = 0
  private probeSource: CanvasImageSource | null = null
  private probeSize = { width: 1, height: 1 }

  /** Średnia jasność tła pod podanym obszarem okna, 0..1. */
  onLuma: ((luma: number) => void) | null = null
  lumaRegion: (() => DOMRect | null) | null = null

  constructor(private canvas: HTMLCanvasElement) {
    this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false })!
    this.setup()
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
    canvas.addEventListener('webglcontextrestored', () => {
      this.setup()
      void this.connect()
    })
    this.probe.width = 24
    this.probe.height = 4
    addEventListener('resize', () => this.invalidate())
    window.argo.onGlassChanged(() => void this.connect())
    window.argo.onVisible((visible) => (visible ? void this.connect() : this.disconnect()))
    void this.connect()
  }

  private setup(): void {
    const { gl } = this
    const program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader')
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    this.program = program
    for (const name of ['uRes', 'uQuad', 'uTex', 'uRect', 'uMap', 'uTint', 'uRadius', 'uBlur', 'uEdge', 'uBend', 'uRim', 'uAlpha', 'uDpr', 'uTexel']) {
      this.uniforms[name] = gl.getUniformLocation(program, name)
    }
    this.texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([120, 128, 140, 255]))
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  add(el: HTMLElement, style: GlassStyle): () => void {
    const surface = { el, style }
    this.surfaces.push(surface)
    this.animate(500)
    const observer = new ResizeObserver(() => this.invalidate())
    observer.observe(el)
    return () => {
      observer.disconnect()
      this.surfaces = this.surfaces.filter((s) => s !== surface)
      this.invalidate()
    }
  }

  /** Rysuj w każdej klatce przez podany czas, np. podczas animacji CSS. */
  animate(ms: number): void {
    this.liveUntil = Math.max(this.liveUntil, performance.now() + ms)
    this.invalidate()
  }

  invalidate(): void {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0
      this.draw()
      if (performance.now() < this.liveUntil) this.invalidate()
    })
  }

  private disconnect(): void {
    this.generation++
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
  }

  private async connect(): Promise<void> {
    this.disconnect()
    const generation = this.generation
    const source = await window.argo.glassSource()
    if (generation !== this.generation) return
    const { screenWidth: sw, screenHeight: sh, offsetX, offsetY } = source
    const toScreen: [number, number, number, number] = [1 / sw, 1 / sh, offsetX / sw, offsetY / sh]

    if (source.screen) {
      try {
        // Połowa rozdzielczości wystarcza, bo obraz i tak jest rozmywany.
        const video = {
          mandatory: {
            chromeMediaSource: 'desktop',
            chromeMediaSourceId: source.screen,
            maxWidth: Math.round(sw / 2),
            maxHeight: Math.round(sh / 2),
            maxFrameRate: 30
          }
        }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video } as unknown as MediaStreamConstraints)
        if (generation !== this.generation) return stream.getTracks().forEach((t) => t.stop())
        const track = stream.getVideoTracks()[0]
        await track.applyConstraints({ cursor: 'never' } as MediaTrackConstraints).catch(() => {})
        track.onended = () => generation === this.generation && setTimeout(() => void this.connect(), 1500)
        const el = document.createElement('video')
        el.muted = true
        el.srcObject = stream
        this.stream = stream
        this.map = toScreen
        const next = (): void => {
          if (generation !== this.generation) return
          this.upload(el, el.videoWidth, el.videoHeight, sw)
          el.requestVideoFrameCallback(next)
        }
        el.requestVideoFrameCallback(next)
        await el.play()
        return
      } catch (error) {
        console.warn('Brak podglądu ekranu, szkło użyje tapety.', error)
      }
    }
    if (source.wallpaper) {
      const image = new Image()
      image.src = source.wallpaper
      await image.decode()
      if (generation !== this.generation) return
      // Dopasowanie „wypełnij”, takie samo jak domyślne w Windows.
      const scale = Math.max(sw / image.width, sh / image.height)
      const w = image.width * scale
      const h = image.height * scale
      this.map = [1 / w, 1 / h, (offsetX + (w - sw) / 2) / w, (offsetY + (h - sh) / 2) / h]
      this.upload(image, image.width, image.height, w)
    }
  }

  private upload(source: TexImageSource & CanvasImageSource, width: number, height: number, cssWidth: number): void {
    if (!width || !height) return
    const { gl } = this
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)
    this.texelsPerPx = width / cssWidth
    this.probeSource = source
    this.probeSize = { width, height }
    this.measure()
    this.invalidate()
  }

  measure(): void {
    const now = performance.now()
    if (!this.onLuma || !this.probeSource || now - this.probedAt < 400) return
    const region = this.lumaRegion?.()
    if (!region || region.width < 1 || region.height < 1) return
    this.probedAt = now
    const [mx, my, ox, oy] = this.map
    const { width, height } = this.probeSize
    const g = this.probe.getContext('2d', { willReadFrequently: true })!
    g.drawImage(
      this.probeSource,
      (region.x * mx + ox) * width, (region.y * my + oy) * height,
      region.width * mx * width, region.height * my * height,
      0, 0, 24, 4
    )
    const { data } = g.getImageData(0, 0, 24, 4)
    let sum = 0
    for (let i = 0; i < data.length; i += 4) sum += data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722
    this.onLuma(sum / (data.length / 4) / 255)
  }

  private draw(): void {
    const { gl, canvas, uniforms: u } = this
    const dpr = devicePixelRatio
    const w = Math.round(innerWidth * dpr)
    const h = Math.round(innerHeight * dpr)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(this.program)
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.uniform2f(u.uRes, innerWidth, innerHeight)
    gl.uniform4f(u.uMap, ...this.map)
    gl.uniform1f(u.uDpr, dpr)
    gl.uniform1f(u.uTexel, this.texelsPerPx)
    for (const { el, style } of this.surfaces) {
      const box = el.getBoundingClientRect()
      const bleed = style.bleed ?? 0
      const r = new DOMRect(box.x - bleed, box.y - bleed, box.width + bleed * 2, box.height + bleed)
      const alpha = Number(getComputedStyle(el).opacity)
      if (alpha <= 0.004 || r.width < 1 || r.bottom < 0 || r.top > innerHeight) continue
      const zoom = el.offsetWidth ? box.width / el.offsetWidth : 1
      gl.uniform4f(u.uQuad, r.x - 1, r.y - 1, r.width + 2, r.height + 2)
      gl.uniform4f(u.uRect, r.x, r.y, r.width, r.height)
      gl.uniform4f(u.uTint, ...style.tint)
      gl.uniform1f(u.uRadius, style.radius * zoom)
      gl.uniform1f(u.uBlur, style.blur)
      gl.uniform1f(u.uEdge, style.edge)
      gl.uniform1f(u.uBend, style.bend)
      gl.uniform1f(u.uRim, style.rim)
      gl.uniform1f(u.uAlpha, alpha)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
  }
}
