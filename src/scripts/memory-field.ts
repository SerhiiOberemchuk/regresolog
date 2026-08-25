/**
 * «Поле пам'яті» — інтерференція концентричних хвиль від кількох джерел,
 * що повільно дрейфують. Візуальна метафора методу: спогад, який
 * піднімається з глибини і розходиться колами по теперішньому.
 *
 * Свідомо на сирому WebGL, а не на Three.js:
 *   Three.js ~600 КБ JS, цей модуль ~4 КБ. Для сайту, який живе з органіки,
 *   різниця у 150× на головному потоці — це різниця в INP і LCP, тобто
 *   безпосередньо в позиціях. Ефект той самий, ціна інша.
 *
 * Бюджет: fullscreen fragment shader, ~20 ALU-операцій на піксель, DPR ≤ 1.5.
 * Малює тільки поки видимий (IntersectionObserver) і поки вкладка активна.
 */

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision mediump float;

uniform vec2  uRes;
uniform float uTime;
uniform vec2  uPointer;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  // Нормалізуємо по висоті, щоб круги лишались кругами на будь-якому екрані
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

  float t = uTime * 0.08;

  // Три джерела хвиль, кожне зі своїм періодом — рисунок ніколи не повторюється
  vec2 c1 = vec2(sin(t * 0.70) * 0.45, cos(t * 0.50) * 0.30);
  vec2 c2 = vec2(cos(t * 0.41) * -0.55, sin(t * 0.63) * 0.38);
  vec2 c3 = uPointer * 0.55;

  float d1 = length(uv - c1);
  float d2 = length(uv - c2);
  float d3 = length(uv - c3);

  // Кола затухають повільно (exp ~1.0), тому лишаються читабельними далеко
  // від центру. Якби вони гасли разом зі свіченням — вийшли б розмиті плями.
  float rings = sin(d1 * 15.0 - t * 2.2) * exp(-d1 * 0.90)
              + sin(d2 * 19.0 - t * 1.7) * exp(-d2 * 1.05)
              + sin(d3 * 13.0 - t * 2.6) * exp(-d3 * 1.30);
  rings *= 0.33;

  // Свічення — окремий, швидко затухаючий шар: дає глибину під колами
  float glow = exp(-d1 * 1.50) * 0.65
             + exp(-d2 * 1.70) * 0.50
             + exp(-d3 * 2.00) * 0.50;

  vec3 ink  = vec3(0.051, 0.043, 0.078);
  vec3 plum = vec3(0.290, 0.210, 0.390);
  vec3 gold = vec3(0.880, 0.750, 0.540);

  vec3 col = ink;
  col = mix(col, plum, clamp(glow, 0.0, 1.0));
  col = mix(col, gold, clamp(rings * 0.42 + rings * glow * 1.1, 0.0, 1.0));

  // Гасимо ліву частину — там лежить заголовок, йому потрібен контраст
  float textGuard = smoothstep(-0.05, 0.68, uv.x);
  col = mix(ink, col, 0.22 + 0.78 * textGuard);

  // Віньєтка
  col *= 1.0 - 0.30 * length(uv);

  // Зерно прибирає бендинг на плавних градієнтах — без нього видно смуги
  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.022;

  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function initMemoryField(canvas: HTMLCanvasElement): () => void {
  const noop = () => {};

  const gl =
    (canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    }) as WebGLRenderingContext | null) ?? null;

  // Немає WebGL — під канвасом лишається CSS-градієнт, секція виглядає цілою
  if (!gl) return noop;

  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return noop;

  const program = gl.createProgram();
  if (!program) return noop;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return noop;
  gl.useProgram(program);

  // Один трикутник накриває весь екран — дешевше за два (менше пікселів на межі)
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(program, "uRes");
  const uTime = gl.getUniformLocation(program, "uTime");
  const uPointer = gl.getUniformLocation(program, "uPointer");

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let width = 0;
  let height = 0;

  const resize = () => {
    // DPR > 1.5 на fullscreen-шейдері дає вчетверо більше пікселів
    // за різницю, якої око не бачить. Ріжемо.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (w === width && h === height) return;
    width = canvas.width = w;
    height = canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uRes, w, h);
  };

  // Курсор тягне за собою третє джерело хвиль — з інерцією, щоб не смикалось
  let pointerX = 0.15;
  let pointerY = 0.05;
  let targetX = 0.15;
  let targetY = 0.05;

  const onPointerMove = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    targetY = -((event.clientY - rect.top) / rect.height - 0.5) * 2;
  };

  const draw = (timeMs: number) => {
    pointerX += (targetX - pointerX) * 0.045;
    pointerY += (targetY - pointerY) * 0.045;
    gl.uniform2f(uPointer, pointerX, pointerY);
    gl.uniform1f(uTime, timeMs * 0.001);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let raf = 0;
  let running = false;

  const loop = (t: number) => {
    draw(t);
    raf = requestAnimationFrame(loop);
  };

  const start = () => {
    if (running || reduced) return;
    running = true;
    raf = requestAnimationFrame(loop);
  };

  const stop = () => {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
  };

  resize();

  if (reduced) {
    // Без анімації — один статичний кадр. Композиція лишається, руху немає.
    draw(0);
  }

  const ro = new ResizeObserver(() => {
    resize();
    if (!running) draw(performance.now());
  });
  ro.observe(canvas);

  // Проскролили далі — перестаємо палити GPU
  const io = new IntersectionObserver(
    ([entry]) => (entry?.isIntersecting ? start() : stop()),
    { threshold: 0 },
  );
  io.observe(canvas);

  const onVisibility = () => {
    if (document.hidden) {
      stop();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < window.innerHeight) start();
  };
  document.addEventListener("visibilitychange", onVisibility);

  window.addEventListener("pointermove", onPointerMove, { passive: true });

  return () => {
    stop();
    ro.disconnect();
    io.disconnect();
    window.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
