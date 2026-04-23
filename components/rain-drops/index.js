export class RainDrops extends HTMLElement {
    constructor() {
        super();
        this._canvas = null;
        this._contentWrapper = null;
        this._observer = null;
        this._onPointerDown = null;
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

        // Effect controls
        const DROP_DENSITY_PER_SEC_PER_100PX = 0.05;
        const DENSITY_REFERENCE_PX = 100;
        const DENSITY_REFERENCE_AREA = DENSITY_REFERENCE_PX * DENSITY_REFERENCE_PX;

        const RIPPLE_LIFETIME_SEC = 6.0;
        const RIPPLE_SPEED_PX_PER_SEC = 42.0;
        const RIPPLE_FRONT_THINNESS = 1.0;
        const RIPPLE_DISPLACEMENT_PX = 42.0;
        const RIPPLE_DECAY_RATE = 2.0;

        const FROST_BLUR_PX = 2.6;
        const FROST_DESATURATION = 0.08;
        const SHADING_STRENGTH = 1.4;

        // Derived values passed to shader
        const rippleLifetime = RIPPLE_LIFETIME_SEC;
        const rippleSpeed = RIPPLE_SPEED_PX_PER_SEC;
        const rippleWidth = RIPPLE_FRONT_THINNESS;
        const displacePx = RIPPLE_DISPLACEMENT_PX;
        const rippleDecay = RIPPLE_DECAY_RATE;
        const frostBlurPx = FROST_BLUR_PX;
        const frostDesat = FROST_DESATURATION;
        const shadingStrength = SHADING_STRENGTH;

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
            uniform vec2  uDropPos[128];
            uniform float uDropTime[128];

            uniform float uRippleLifetime;
            uniform float uRippleSpeed;
            uniform float uRippleWidth;
            uniform float uDisplacePx;
            uniform float uRippleDecay;
            uniform float uFrostBlurPx;
            uniform float uFrostDesat;
            uniform float uShadingStrength;

            void main() {
                vec2 uv     = v;
                vec2 fragPx = uv * uResolution;
                float edgeSoftPx = 10.0;
                float trainFreq = 0.40;
                float trainDecay = 0.055;
                float frontSoftPx = 12.0;
                float trainWeight = 0.85;
                float frontWeight = 0.55;
                float sharpTrainGain = 0.70;
                float sharpFillGain = 0.90;
                float maskLow = 0.04;
                float maskHigh = 0.58;

                vec2 totalOffsetPx = vec2(0.0);
                float sharpMask = 0.0;

                for (int i = 0; i < 128; i++) {
                    float age = uTime - uDropTime[i];
                    if (age < 0.0 || age > uRippleLifetime + 0.75) continue;

                    vec2  centerPx = uDropPos[i] * uResolution;
                    vec2  deltaPx  = fragPx - centerPx;
                    float distPx   = length(deltaPx);
                    vec2  dir      = distPx > 0.001 ? (deltaPx / distPx) : vec2(0.0);

                    // Primary ripple ring
                    if (age < uRippleLifetime) {
                        float radius   = age * uRippleSpeed;
                        float ringDist = distPx - radius;
                        float timeFade = exp(-age * (uRippleDecay / uRippleLifetime));

                        // Concentric wave train inside the expanding front.
                        float behind = max(0.0, radius - distPx);
                        float inside = 1.0 - smoothstep(radius - frontSoftPx, radius + frontSoftPx, distPx);
                        float train = sin(behind * trainFreq) * exp(-behind * trainDecay);
                        float frontRing = exp(-ringDist * ringDist * uRippleWidth);
                        float amp = (train * trainWeight + frontRing * frontWeight) * inside * timeFade;
                        totalOffsetPx += dir * amp * uDisplacePx;
                        sharpMask += abs(train) * inside * timeFade * sharpTrainGain;
                    }

                    // Sharp interior follows ripple size and fades out continuously as it grows.
                    if (age >= 0.0 && age <= uRippleLifetime) {
                        float life01 = clamp(age / uRippleLifetime, 0.0, 1.0);
                        float fillRadius = age * uRippleSpeed;
                        float fadeOut = 1.0 - smoothstep(0.0, 1.0, life01);
                        float fill = 1.0 - smoothstep(fillRadius - edgeSoftPx, fillRadius + edgeSoftPx, distPx);
                        sharpMask += fill * fadeOut * sharpFillGain;
                    }

                }

                // Apply UV displacement (ripple)
                totalOffsetPx = clamp(totalOffsetPx, vec2(-uDisplacePx), vec2(uDisplacePx));
                vec2 sampleUv = uv + (totalOffsetPx / uResolution);

                // Global frosted window: smooth blur to avoid mip-level blockiness.
                vec2 px = vec2(1.0) / uResolution;
                vec2 b = px * uFrostBlurPx;
                vec4 blurred = vec4(0.0);
                blurred += texture2D(u, clamp(uv + vec2(0.0, 0.0), 0.0, 1.0)) * 0.18;
                blurred += texture2D(u, clamp(uv + vec2( b.x, 0.0), 0.0, 1.0)) * 0.11;
                blurred += texture2D(u, clamp(uv + vec2(-b.x, 0.0), 0.0, 1.0)) * 0.11;
                blurred += texture2D(u, clamp(uv + vec2(0.0,  b.y), 0.0, 1.0)) * 0.11;
                blurred += texture2D(u, clamp(uv + vec2(0.0, -b.y), 0.0, 1.0)) * 0.11;
                blurred += texture2D(u, clamp(uv + vec2( b.x,  b.y), 0.0, 1.0)) * 0.07;
                blurred += texture2D(u, clamp(uv + vec2(-b.x,  b.y), 0.0, 1.0)) * 0.07;
                blurred += texture2D(u, clamp(uv + vec2( b.x, -b.y), 0.0, 1.0)) * 0.07;
                blurred += texture2D(u, clamp(uv + vec2(-b.x, -b.y), 0.0, 1.0)) * 0.07;
                blurred += texture2D(u, clamp(uv + vec2( 1.9 * b.x, 0.8 * b.y), 0.0, 1.0)) * 0.05;
                blurred += texture2D(u, clamp(uv + vec2(-1.9 * b.x, -0.8 * b.y), 0.0, 1.0)) * 0.05;
                float blurLum = dot(blurred.rgb, vec3(0.299, 0.587, 0.114));
                blurred.rgb = mix(blurred.rgb, vec3(blurLum), uFrostDesat);

                // Drops locally recover a sharper refracted sample on top of frosted base.
                vec4 refracted = texture2D(u, clamp(sampleUv, 0.0, 1.0));
                float mask = smoothstep(maskLow, maskHigh, sharpMask);
                vec4 color = mix(blurred, refracted, mask);

                // Subtle depth lighting so ripples read better on smooth backgrounds.
                vec3 lumW = vec3(0.299, 0.587, 0.114);
                vec2 lightDir = normalize(vec2(-0.82, -0.46));
                vec2 shadeStep = px * 2.0;
                float lA = dot(texture2D(u, clamp(sampleUv - lightDir * shadeStep, 0.0, 1.0)).rgb, lumW);
                float lB = dot(texture2D(u, clamp(sampleUv + lightDir * shadeStep, 0.0, 1.0)).rgb, lumW);
                float emboss = (lA - lB) * (0.95 * uShadingStrength);

                float flowLen = length(totalOffsetPx);
                float depth = mask * clamp(flowLen / (uDisplacePx + 0.0001), 0.0, 1.0);
                vec2 flowN = flowLen > 0.0001 ? (totalOffsetPx / flowLen) : vec2(0.0, -1.0);
                float spec = pow(clamp(dot(flowN, -lightDir) * 0.5 + 0.5, 0.0, 1.0), 3.4) * depth * (0.18 * uShadingStrength);

                color.rgb += emboss * depth * vec3(0.34, 0.37, 0.43);
                color.rgb += vec3(spec);
                color.rgb -= vec3(depth * (0.048 * uShadingStrength));
                color.rgb = clamp(color.rgb, 0.0, 1.0);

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
        const uRippleLifetime   = gl.getUniformLocation(program, 'uRippleLifetime');
        const uRippleSpeed      = gl.getUniformLocation(program, 'uRippleSpeed');
        const uRippleWidth      = gl.getUniformLocation(program, 'uRippleWidth');
        const uDisplacePx       = gl.getUniformLocation(program, 'uDisplacePx');
        const uRippleDecay      = gl.getUniformLocation(program, 'uRippleDecay');
        const uFrostBlurPx      = gl.getUniformLocation(program, 'uFrostBlurPx');
        const uFrostDesat       = gl.getUniformLocation(program, 'uFrostDesat');
        const uShadingStrength  = gl.getUniformLocation(program, 'uShadingStrength');

        // Upload static uniforms once
        gl.uniform1f(uRippleLifetime,  rippleLifetime);
        gl.uniform1f(uRippleSpeed,     rippleSpeed);
        gl.uniform1f(uRippleWidth,     rippleWidth);
        gl.uniform1f(uDisplacePx,      displacePx);
        gl.uniform1f(uRippleDecay,     rippleDecay);
        gl.uniform1f(uFrostBlurPx,     frostBlurPx);
        gl.uniform1f(uFrostDesat,      frostDesat);
        gl.uniform1f(uShadingStrength, shadingStrength);

        // 5. Texture
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        // 6. Drop state (circular buffer)
        const MAX_DROPS = 128;
        const dropPos  = new Float32Array(MAX_DROPS * 2);
        const dropTime = new Float32Array(MAX_DROPS);

        for (let i = 0; i < MAX_DROPS; i++) {
            dropTime[i] = -1000;
        }

        let dropHead = 0;
        const startTime = performance.now();
        let lastNow = startTime;

        function spawnDropAt(u, v, nowSeconds) {
            const i = dropHead;
            dropPos[i * 2]     = Math.min(1.0, Math.max(0.0, u));
            dropPos[i * 2 + 1] = Math.min(1.0, Math.max(0.0, v));
            dropTime[i] = nowSeconds;
            dropHead = (dropHead + 1) % MAX_DROPS;
        }

        function spawnDrop(nowSeconds) {
            const margin = 0.08;
            const u = margin + Math.random() * (1 - 2 * margin);
            const v = margin + Math.random() * (1 - 2 * margin);
            spawnDropAt(u, v, nowSeconds);
        }

        const contentWrapper = this._contentWrapper;

        this._onPointerDown = (event) => {
            const rect = canvas.getBoundingClientRect();
            if (!rect.width || !rect.height) return;

            const u = (event.clientX - rect.left) / rect.width;
            const v = (event.clientY - rect.top) / rect.height;
            const nowSeconds = (performance.now() - startTime) * 0.001;
            spawnDropAt(u, v, nowSeconds);
        };
        canvas.addEventListener('pointerdown', this._onPointerDown);

        function render() {
            if (!canvas.isConnected) return;

            const now = performance.now();
            const elapsed  = (now - startTime)  * 0.001;
            const deltaTime = (now - lastNow) * 0.001;
            lastNow = now;

            // Poisson spawn scaled by canvas area
            const areaPx = Math.max(1, canvas.width * canvas.height);
            const spawnRate = DROP_DENSITY_PER_SEC_PER_100PX * (areaPx / DENSITY_REFERENCE_AREA);
            if (Math.random() < spawnRate * deltaTime) {
                spawnDrop(elapsed);
            }

            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.texElementImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, contentWrapper);

            gl.uniform1f(uTime, elapsed);
            gl.uniform2f(uResolution, canvas.width, canvas.height);
            gl.uniform2fv(uDropPos,  dropPos);
            gl.uniform1fv(uDropTime, dropTime);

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
