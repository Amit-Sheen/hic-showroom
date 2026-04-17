export class PrismaticShift extends HTMLElement {
    constructor() {
        super();
        this._canvas = null;
        this._contentWrapper = null;
        this._observer = null;
        this._isMounted = false;
    }

    connectedCallback() {
        if (this._isMounted) return;

        this._canvas = document.createElement('canvas');
        const gl = this._canvas.getContext('webgl2');
        if (!gl || !gl.texElementImage2D) {
            console.warn('prismatic-shift: HTML-in-Canvas API not supported in this browser.');
            return;
        }

        this._replaceHostWithCanvas();
        this._mountPipeline();
        this._isMounted = true;
    }

    disconnectedCallback() {}

    _replaceHostWithCanvas() {
        for (const attr of Array.from(this.attributes)) {
            this._canvas.setAttribute(attr.name, attr.value);
        }
        this._canvas.setAttribute('layoutsubtree', '');

        this._contentWrapper = document.createElement('div');
        this._contentWrapper.style.width = '100%';
        this._contentWrapper.style.height = '100%';

        while (this.firstChild) {
            this._contentWrapper.appendChild(this.firstChild);
        }

        this._canvas.appendChild(this._contentWrapper);
        this.replaceWith(this._canvas);
    }

    _mountPipeline() {
        const canvas = this._canvas;
        const gl = canvas.getContext('webgl2');

        const effectStrength = (parseFloat(canvas.getAttribute('data-strength')) || 10) / 10;

        // 1. Shaders
        const vsSource = `
            attribute vec2 p;
            varying vec2 v;
            void main() {
                v = vec2(p.x, -p.y) * 0.5 + 0.5;
                gl_Position = vec4(p, 0, 1);
            }
        `;

        const fsSource = `
            precision mediump float;
            varying vec2 v;

            uniform sampler2D u;
            uniform float uTime;
            uniform float uAspect;
            uniform vec2 uMouse;
            uniform float uMouseActive;
            uniform float uEffectStrength;
            uniform vec2 uResolution;

            float hash(vec2 p) {
                return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }

            float noise(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                vec2 u2 = f * f * (3.0 - 2.0 * f);

                float a = hash(i + vec2(0.0, 0.0));
                float b = hash(i + vec2(1.0, 0.0));
                float c = hash(i + vec2(0.0, 1.0));
                float d = hash(i + vec2(1.0, 1.0));

                return mix(mix(a, b, u2.x), mix(c, d, u2.x), u2.y);
            }

            float fbm(vec2 p) {
                float v = 0.0;
                float a = 0.5;
                for (int i = 0; i < 4; i++) {
                    v += noise(p) * a;
                    p *= 2.0;
                    a *= 0.5;
                }
                return v;
            }

            void main() {
                vec2 uv = v;
                vec2 frag = vec2(uv.x * uAspect, uv.y);
                vec2 m = vec2(uMouse.x * uAspect, uMouse.y);
                vec2 md = frag - m;
                float mouseDist = length(md);
                float mouseAtt = uMouseActive * exp(-mouseDist * 4.2);

                // Global slow color drift.
                vec2 drift = vec2(
                    sin(uTime * 0.65 + uv.y * 8.0),
                    cos(uTime * 0.55 + uv.x * 7.0)
                ) * 0.0012;

                // Per-channel distortion fields.
                float nr = fbm(frag * 5.5 + vec2(uTime * 0.12, -uTime * 0.09));
                float ng = fbm(frag * 5.1 + vec2(-uTime * 0.08, uTime * 0.11));
                float nb = fbm(frag * 5.9 + vec2(uTime * 0.1, uTime * 0.07));

                vec2 rDir = normalize(vec2(cos(nr * 6.2831), sin(nr * 6.2831)) + vec2(0.0001));
                vec2 gDir = normalize(vec2(cos(ng * 6.2831), sin(ng * 6.2831)) + vec2(0.0001));
                vec2 bDir = normalize(vec2(cos(nb * 6.2831), sin(nb * 6.2831)) + vec2(0.0001));

                // Mouse adds local chromatic split boost, not a trail.
                vec2 mouseDir = mouseDist > 0.0001 ? (md / mouseDist) : vec2(0.0);
                vec2 mouseSplit = mouseDir * (0.004 + 0.008 * mouseAtt);

                float refScale = 800.0 / uResolution.y;
                vec2 offR = (drift + rDir * 0.0038 + mouseSplit) * uEffectStrength * refScale;
                vec2 offG = (drift + gDir * 0.0026) * uEffectStrength * refScale;
                vec2 offB = (drift + bDir * 0.0038 - mouseSplit) * uEffectStrength * refScale;

                vec2 uvR = clamp(uv + vec2(offR.x / uAspect, offR.y), 0.0, 1.0);
                vec2 uvG = clamp(uv + vec2(offG.x / uAspect, offG.y), 0.0, 1.0);
                vec2 uvB = clamp(uv + vec2(offB.x / uAspect, offB.y), 0.0, 1.0);

                vec4 srcR = texture2D(u, uvR);
                vec4 srcG = texture2D(u, uvG);
                vec4 srcB = texture2D(u, uvB);

                vec3 color = vec3(srcR.r, srcG.g, srcB.b);
                float alpha = srcG.a;

                // Small scanline shimmer for extra texture.
                float scanRaw = 0.985 + 0.015 * sin(uv.y * 900.0 + uTime * 1.8);
                float scan = 1.0 + (scanRaw - 1.0) * uEffectStrength;
                color *= scan;

                gl_FragColor = vec4(color, alpha);
            }
        `;

        // 2. Compile & Link
        const program = gl.createProgram();
        [vsSource, fsSource].forEach((src, i) => {
            const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            gl.attachShader(program, s);
        });
        gl.linkProgram(program);
        gl.useProgram(program);

        // 3. Geometry
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const pos = gl.getAttribLocation(program, 'p');
        gl.enableVertexAttribArray(pos);
        gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

        const timeLocation = gl.getUniformLocation(program, 'uTime');
        const aspectLocation = gl.getUniformLocation(program, 'uAspect');
        const mouseLocation = gl.getUniformLocation(program, 'uMouse');
        const mouseActiveLocation = gl.getUniformLocation(program, 'uMouseActive');
        const effectStrengthLocation = gl.getUniformLocation(program, 'uEffectStrength');
        const resolutionLocation = gl.getUniformLocation(program, 'uResolution');

        // 4. Texture
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

        const startTime = performance.now();
        let mouseX = 0.5;
        let mouseY = 0.5;
        let mouseActive = 0;

        canvas.addEventListener('pointermove', (event) => {
            const rect = canvas.getBoundingClientRect();
            mouseX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
            mouseY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
            mouseActive = 1;
        });

        canvas.addEventListener('pointerleave', () => {
            mouseActive = 0;
        });

        const contentWrapper = this._contentWrapper;
        function render() {
            if (!canvas.isConnected) return;

            const now = performance.now();
            const elapsed = (now - startTime) * 0.001;

            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.texElementImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, contentWrapper);
            gl.uniform1f(timeLocation, elapsed);
            gl.uniform1f(aspectLocation, canvas.width / canvas.height);
            gl.uniform2f(mouseLocation, mouseX, mouseY);
            gl.uniform1f(mouseActiveLocation, mouseActive);
            gl.uniform1f(effectStrengthLocation, effectStrength);
            gl.uniform2f(resolutionLocation, canvas.width, canvas.height);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

            canvas.requestPaint();
        }

        canvas.addEventListener('paint', () => requestAnimationFrame(render));
        canvas.requestPaint();

        // Keep canvas backing size in sync with layout size.
        this._observer = new ResizeObserver(([entry]) => {
            canvas.width = entry.devicePixelContentBoxSize[0].inlineSize;
            canvas.height = entry.devicePixelContentBoxSize[0].blockSize;

            gl.viewport(0, 0, canvas.width, canvas.height);
        });
        this._observer.observe(canvas, { box: 'device-pixel-content-box' });
    }
}

if (!customElements.get('prismatic-shift')) {
    customElements.define('prismatic-shift', PrismaticShift);
}
