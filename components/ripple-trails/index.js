export class RippleTrails extends HTMLElement {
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
            console.warn('ripple-trails: HTML-in-Canvas API not supported in this browser.');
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

        const strength = parseFloat(canvas.getAttribute('data-strength')) || 1;
        const size = parseFloat(canvas.getAttribute('data-size')) || 1;
        const speed = parseFloat(canvas.getAttribute('data-speed')) || 1;

        const lifetimeSec = 2.6 / speed;
        const waveFrequencyPx = 0.5 / size;
        const waveSpeed = 16.0 * speed;
        const spatialDecayPx = 0.03 / size;
        const timeDecay = 1.7 * speed;
        const displacementPx = 9.6 * strength;
        const clampPx = 18.0 * strength;
        const maxAmplitude = 1.8 * strength;
        const firstRippleAmplitude = 2.5 * strength;

        // 1. Shaders
        const vsSource = `
            attribute vec2 p; varying vec2 v;
            void main() { v = vec2(p.x, -p.y) * 0.5 + 0.5; gl_Position = vec4(p, 0, 1); }
        `;
        const fsSource = `
            precision mediump float;
            varying vec2 v;
            uniform sampler2D u;
            uniform float uTime;
            uniform vec2 uResolution;
            uniform float uLifetime;
            uniform float uWaveFrequency;
            uniform float uWaveSpeed;
            uniform float uSpatialDecay;
            uniform float uTimeDecay;
            uniform float uDisplacement;
            uniform float uClampPx;
            uniform vec2 uRipplePos[24];
            uniform float uRippleTime[24];
            uniform float uRippleAmp[24];

            void main() {
                vec2 uv = v;
                vec2 fragPx = uv * uResolution;
                vec2 totalOffsetPx = vec2(0.0);

                for (int i = 0; i < 24; i++) {
                    float age = uTime - uRippleTime[i];
                    if (age < 0.0 || age > uLifetime) {
                        continue;
                    }

                    vec2 centerPx = uRipplePos[i] * uResolution;
                    vec2 deltaPx = fragPx - centerPx;
                    float distPx = length(deltaPx);
                    vec2 dir = distPx > 0.0001 ? (deltaPx / distPx) : vec2(0.0);

                    float wave = sin(distPx * uWaveFrequency - age * uWaveSpeed);
                    float spatialFade = exp(-distPx * uSpatialDecay);
                    float timeFade = exp(-age * uTimeDecay);
                    float ripple = wave * spatialFade * timeFade * uRippleAmp[i];

                    totalOffsetPx += dir * ripple * uDisplacement;
                }

                totalOffsetPx = clamp(totalOffsetPx, vec2(-uClampPx), vec2(uClampPx));
                vec2 sampleUv = uv + (totalOffsetPx / uResolution);
                gl_FragColor = texture2D(u, clamp(sampleUv, 0.0, 1.0));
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
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
        const pos = gl.getAttribLocation(program, 'p');
        gl.enableVertexAttribArray(pos);
        gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

        const timeLocation = gl.getUniformLocation(program, 'uTime');
        const resolutionLocation = gl.getUniformLocation(program, 'uResolution');
        const lifetimeLocation = gl.getUniformLocation(program, 'uLifetime');
        const waveFrequencyLocation = gl.getUniformLocation(program, 'uWaveFrequency');
        const waveSpeedLocation = gl.getUniformLocation(program, 'uWaveSpeed');
        const spatialDecayLocation = gl.getUniformLocation(program, 'uSpatialDecay');
        const timeDecayLocation = gl.getUniformLocation(program, 'uTimeDecay');
        const displacementLocation = gl.getUniformLocation(program, 'uDisplacement');
        const clampPxLocation = gl.getUniformLocation(program, 'uClampPx');
        const ripplePosLocation = gl.getUniformLocation(program, 'uRipplePos');
        const rippleTimeLocation = gl.getUniformLocation(program, 'uRippleTime');
        const rippleAmpLocation = gl.getUniformLocation(program, 'uRippleAmp');

        // 4. Texture & Blending
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

        const startTime = performance.now();
        const MAX_RIPPLES = 24;
        const ripplePos = new Float32Array(MAX_RIPPLES * 2);
        const rippleTime = new Float32Array(MAX_RIPPLES);
        const rippleAmp = new Float32Array(MAX_RIPPLES);

        for (let i = 0; i < MAX_RIPPLES; i++) {
            ripplePos[i * 2] = 0.5;
            ripplePos[i * 2 + 1] = 0.5;
            rippleTime[i] = -1000;
            rippleAmp[i] = 0;
        }

        let rippleHead = 0;
        let lastPointerX = 0;
        let lastPointerY = 0;
        let hasPointer = false;

        function spawnRipple(x, y, amplitude, nowSeconds) {
            const i = rippleHead;
            ripplePos[i * 2] = x;
            ripplePos[i * 2 + 1] = y;
            rippleTime[i] = nowSeconds;
            rippleAmp[i] = Math.max(0.35, Math.min(maxAmplitude, amplitude));
            rippleHead = (rippleHead + 1) % MAX_RIPPLES;
        }

        canvas.addEventListener('pointermove', (event) => {
            const rect = canvas.getBoundingClientRect();
            const x = (event.clientX - rect.left) / rect.width;
            const y = (event.clientY - rect.top) / rect.height;

            const uvX = Math.max(0, Math.min(1, x));
            const uvY = Math.max(0, Math.min(1, y));
            const nowSeconds = (performance.now() - startTime) * 0.001;

            if (hasPointer) {
                const dx = event.clientX - lastPointerX;
                const dy = event.clientY - lastPointerY;
                const pointerSpeed = Math.sqrt(dx * dx + dy * dy);

                if (pointerSpeed > 0.8) {
                    const amplitude = Math.min(maxAmplitude, pointerSpeed * 0.055);
                    spawnRipple(uvX, uvY, amplitude, nowSeconds);
                }
            } else {
                spawnRipple(uvX, uvY, firstRippleAmplitude, nowSeconds);
            }

            lastPointerX = event.clientX;
            lastPointerY = event.clientY;
            hasPointer = true;
        });

        canvas.addEventListener('pointerleave', () => {
            hasPointer = false;
        });

        const contentWrapper = this._contentWrapper;
        function render() {
            if (!canvas.isConnected) return;

            const now = performance.now();
            const elapsed = (now - startTime) * 0.001;

            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.texElementImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, contentWrapper);
            gl.uniform1f(timeLocation, elapsed);
            gl.uniform2f(resolutionLocation, canvas.width, canvas.height);
            gl.uniform1f(lifetimeLocation, lifetimeSec);
            gl.uniform1f(waveFrequencyLocation, waveFrequencyPx);
            gl.uniform1f(waveSpeedLocation, waveSpeed);
            gl.uniform1f(spatialDecayLocation, spatialDecayPx);
            gl.uniform1f(timeDecayLocation, timeDecay);
            gl.uniform1f(displacementLocation, displacementPx);
            gl.uniform1f(clampPxLocation, clampPx);
            gl.uniform2fv(ripplePosLocation, ripplePos);
            gl.uniform1fv(rippleTimeLocation, rippleTime);
            gl.uniform1fv(rippleAmpLocation, rippleAmp);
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

if (!customElements.get('ripple-trails')) {
    customElements.define('ripple-trails', RippleTrails);
}
