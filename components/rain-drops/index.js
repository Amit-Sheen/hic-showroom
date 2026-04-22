export class RainDrops extends HTMLElement {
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
            console.warn('rain-drops: HTML-in-Canvas API not supported in this browser.');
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

        const frequency = parseFloat(canvas.getAttribute('data-frequency')) || 4;
        const strength  = parseFloat(canvas.getAttribute('data-strength'))  || 3;
        const fade      = parseFloat(canvas.getAttribute('data-fade'))      || 1;

        // Derived constants
        const rippleLifetime  = 2.2;           // seconds — how long ripple ring lasts
        const rippleSpeed     = 120.0;         // px/s — ring expansion speed
        const rippleWidth     = 0.012;         // controls ring thinness (higher = thinner)
        const displacePx      = 17.0 * strength;
        const spotSigma       = 55.0;          // base wet-spot radius in px
        const spotDarkness    = 0.05 * strength;
        const fadeRate        = 0.28 * fade;   // per-second exp decay of wet spot
        const warpAmount      = 22.0;          // px — noise warp strength

        // 1. Shaders
        const vsSource = `
            attribute vec2 p; varying vec2 v;
            void main() { v = vec2(p.x, -p.y) * 0.5 + 0.5; gl_Position = vec4(p, 0, 1); }
        `;

        const fsSource = `
            precision highp float;
            varying vec2 v;
            uniform sampler2D u;
            uniform float uTime;
            uniform vec2  uResolution;
            uniform vec2  uDropPos[24];
            uniform float uDropTime[24];
            uniform float uDropSeed[24];

            uniform float uRippleLifetime;
            uniform float uRippleSpeed;
            uniform float uRippleWidth;
            uniform float uDisplacePx;
            uniform float uSpotSigma;
            uniform float uSpotDarkness;
            uniform float uFadeRate;
            uniform float uWarpAmount;

            // value noise
            float hash(vec2 p) {
                return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
            }
            float noise(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                vec2 s = f * f * (3.0 - 2.0 * f);
                return mix(
                    mix(hash(i),                  hash(i + vec2(1.0, 0.0)), s.x),
                    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), s.x),
                    s.y
                );
            }

            void main() {
                vec2 uv     = v;
                vec2 fragPx = uv * uResolution;

                vec2  totalOffsetPx = vec2(0.0);
                float totalDarken   = 0.0;

                for (int i = 0; i < 24; i++) {
                    float age = uTime - uDropTime[i];
                    if (age < 0.0 || age > uRippleLifetime + 8.0) continue;

                    vec2  centerPx = uDropPos[i] * uResolution;
                    vec2  deltaPx  = fragPx - centerPx;
                    float distPx   = length(deltaPx);
                    vec2  dir      = distPx > 0.001 ? (deltaPx / distPx) : vec2(0.0);

                    // Ripple ring
                    if (age < uRippleLifetime) {
                        float radius   = age * uRippleSpeed;
                        float ringDist = distPx - radius;
                        float ring     = exp(-ringDist * ringDist * uRippleWidth);
                        float timeFade = exp(-age * (2.8 / uRippleLifetime));
                        totalOffsetPx += dir * ring * timeFade * uDisplacePx;
                    }

                    // Wet spot (noise-warped)
                    float seed   = uDropSeed[i];
                    // warp the delta vector using 2D noise so the spot is irregular
                    vec2 noiseUv = deltaPx * 0.015 + vec2(seed, seed * 1.618);
                    float nx = noise(noiseUv) - 0.5;
                    float ny = noise(noiseUv + vec2(3.7, 1.9)) - 0.5;
                    vec2 warped  = deltaPx + vec2(nx, ny) * uWarpAmount;

                    float sigma2   = uSpotSigma * uSpotSigma;
                    float spotFall = exp(-dot(warped, warped) / sigma2);
                    float spotFade = exp(-age * uFadeRate);
                    totalDarken   += spotFall * spotFade * uSpotDarkness;
                }

                // Apply UV displacement (ripple)
                totalOffsetPx = clamp(totalOffsetPx, vec2(-uDisplacePx), vec2(uDisplacePx));
                vec2 sampleUv = uv + (totalOffsetPx / uResolution);

                vec4 color = texture2D(u, clamp(sampleUv, 0.0, 1.0));

                // Apply wet-spot darkening on top
                totalDarken = clamp(totalDarken, 0.0, 0.92);
                color.rgb  *= (1.0 - totalDarken);

                gl_FragColor = color;
            }
        `;

        // 2. Compile & link
        const program = gl.createProgram();
        [vsSource, fsSource].forEach((src, i) => {
            const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            gl.attachShader(program, s);
        });
        gl.linkProgram(program);
        gl.useProgram(program);

        // 3. Geometry (full-screen quad)
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
        const posLoc = gl.getAttribLocation(program, 'p');
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

        // 4. Uniform locations
        const uTime             = gl.getUniformLocation(program, 'uTime');
        const uResolution       = gl.getUniformLocation(program, 'uResolution');
        const uDropPos          = gl.getUniformLocation(program, 'uDropPos');
        const uDropTime         = gl.getUniformLocation(program, 'uDropTime');
        const uDropSeed         = gl.getUniformLocation(program, 'uDropSeed');
        const uRippleLifetime   = gl.getUniformLocation(program, 'uRippleLifetime');
        const uRippleSpeed      = gl.getUniformLocation(program, 'uRippleSpeed');
        const uRippleWidth      = gl.getUniformLocation(program, 'uRippleWidth');
        const uDisplacePx       = gl.getUniformLocation(program, 'uDisplacePx');
        const uSpotSigma        = gl.getUniformLocation(program, 'uSpotSigma');
        const uSpotDarkness     = gl.getUniformLocation(program, 'uSpotDarkness');
        const uFadeRate         = gl.getUniformLocation(program, 'uFadeRate');
        const uWarpAmount       = gl.getUniformLocation(program, 'uWarpAmount');

        // Upload static uniforms once
        gl.uniform1f(uRippleLifetime,  rippleLifetime);
        gl.uniform1f(uRippleSpeed,     rippleSpeed);
        gl.uniform1f(uRippleWidth,     rippleWidth);
        gl.uniform1f(uDisplacePx,      displacePx);
        gl.uniform1f(uSpotSigma,       spotSigma);
        gl.uniform1f(uSpotDarkness,    spotDarkness);
        gl.uniform1f(uFadeRate,        fadeRate);
        gl.uniform1f(uWarpAmount,      warpAmount);

        // 5. Texture
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

        // 6. Drop state (circular buffer)
        const MAX_DROPS = 24;
        const dropPos  = new Float32Array(MAX_DROPS * 2);
        const dropTime = new Float32Array(MAX_DROPS);
        const dropSeed = new Float32Array(MAX_DROPS);

        for (let i = 0; i < MAX_DROPS; i++) {
            dropTime[i] = -1000;
        }

        let dropHead = 0;
        const startTime = performance.now();
        let lastNow = startTime;

        function spawnDrop(nowSeconds) {
            const i = dropHead;
            const margin = 0.08;
            dropPos[i * 2]     = margin + Math.random() * (1 - 2 * margin);
            dropPos[i * 2 + 1] = margin + Math.random() * (1 - 2 * margin);
            dropTime[i] = nowSeconds;
            dropSeed[i] = Math.random() * 100.0;
            dropHead = (dropHead + 1) % MAX_DROPS;
        }

        const contentWrapper = this._contentWrapper;

        function render() {
            if (!canvas.isConnected) return;

            const now = performance.now();
            const elapsed  = (now - startTime)  * 0.001;
            const deltaTime = (now - lastNow) * 0.001;
            lastNow = now;

            // Poisson spawn
            if (Math.random() < frequency * deltaTime) {
                spawnDrop(elapsed);
            }

            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.texElementImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, contentWrapper);

            gl.uniform1f(uTime, elapsed);
            gl.uniform2f(uResolution, canvas.width, canvas.height);
            gl.uniform2fv(uDropPos,  dropPos);
            gl.uniform1fv(uDropTime, dropTime);
            gl.uniform1fv(uDropSeed, dropSeed);

            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

            canvas.requestPaint();
        }

        canvas.addEventListener('paint', () => requestAnimationFrame(render));
        canvas.requestPaint();

        // 7. Resize observer
        this._observer = new ResizeObserver(([entry]) => {
            canvas.width  = entry.devicePixelContentBoxSize[0].inlineSize;
            canvas.height = entry.devicePixelContentBoxSize[0].blockSize;
            gl.viewport(0, 0, canvas.width, canvas.height);
        });
        this._observer.observe(canvas, { box: 'device-pixel-content-box' });
    }
}

if (!customElements.get('rain-drops')) {
    customElements.define('rain-drops', RainDrops);
}
