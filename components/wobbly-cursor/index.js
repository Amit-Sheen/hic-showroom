export class WobblyCursor extends HTMLElement {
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
            console.warn('wobbly-cursor: HTML-in-Canvas API not supported in this browser.');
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

        const tintAttr = canvas.getAttribute('data-tint');
        const tint = tintAttr ? tintAttr.split(',').map(Number) : [0.18, 0.45, 1.0];
        const rippleSize = parseFloat(canvas.getAttribute('data-size')) || 240;
        const effectStrength = Math.pow((parseFloat(canvas.getAttribute('data-strength')) || 100) / 100, 3);

        // 1. Shaders
        const vsSource = `
            attribute vec2 p; varying vec2 v;
            void main() { v = vec2(p.x, -p.y) * 0.5 + 0.5; gl_Position = vec4(p, 0, 1); }
        `;
        const fsSource = `
            precision mediump float;
            varying vec2 v;
            uniform sampler2D u;
            uniform vec2 uMouse;
            uniform float uTime;
            uniform float uMove;
            uniform vec2 uResolution;
            uniform float uRippleSize;
            uniform float uEffectStrength;
            uniform vec3 uTint;

            void main() { 
                vec2 toPx = (v - uMouse) * uResolution;

                float distPx = length(toPx);
                vec2 dir = distPx > 0.0001 ? toPx / distPx : vec2(0.0);
                float dist = distPx / uRippleSize;
                float sizeScale = uRippleSize / uResolution.y;

                float wave = sin(dist * 48.0 - uTime * 9.0) * exp(-dist * 10.0);
                float intensity = (0.018 + (uMove * 0.05)) * sizeScale * uEffectStrength;
                vec2 rippleOffset = dir * wave * intensity;

                vec2 sampleUv = v + rippleOffset;
                vec4 c = texture2D(u, clamp(sampleUv, 0.0, 1.0));

                // Subtle edge glow around the ripple ring for extra clarity.
                float ring = exp(-abs(dist - 0.12) * 60.0) * (0.2 + uMove * 0.7) * uEffectStrength;
                vec3 ringTint = uTint * ring;
                gl_FragColor = vec4(c.rgb + ringTint, c.a);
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

        const mouseLocation = gl.getUniformLocation(program, 'uMouse');
        const timeLocation = gl.getUniformLocation(program, 'uTime');
        const moveLocation = gl.getUniformLocation(program, 'uMove');
        const resolutionLocation = gl.getUniformLocation(program, 'uResolution');
        const rippleSizeLocation = gl.getUniformLocation(program, 'uRippleSize');
        const effectStrengthLocation = gl.getUniformLocation(program, 'uEffectStrength');
        const tintLocation = gl.getUniformLocation(program, 'uTint');

        // 4. Texture & Blending
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

        let mouseX = 0.5;
        let mouseY = 0.5;
        let moveStrength = 0;
        let lastPointerX = 0;
        let lastPointerY = 0;
        let hasPointer = false;
        const startTime = performance.now();

        canvas.addEventListener('pointermove', (event) => {
            const rect = canvas.getBoundingClientRect();
            const x = (event.clientX - rect.left) / rect.width;
            const y = (event.clientY - rect.top) / rect.height;

            mouseX = Math.max(0, Math.min(1, x));
            mouseY = Math.max(0, Math.min(1, y));

            if (hasPointer) {
                const dx = event.clientX - lastPointerX;
                const dy = event.clientY - lastPointerY;
                const speed = Math.sqrt(dx * dx + dy * dy);
                moveStrength = Math.min(1, moveStrength + speed * 0.02);
            }

            lastPointerX = event.clientX;
            lastPointerY = event.clientY;
            hasPointer = true;
        });

        const contentWrapper = this._contentWrapper;
        function render() {
            if (!canvas.isConnected) return;

            const now = performance.now();
            const elapsed = (now - startTime) * 0.001;

            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.texElementImage2D(gl.TEXTURE_2D, gl.RGBA8, contentWrapper);
            // gl.texElementImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, contentWrapper);
            gl.uniform2f(mouseLocation, mouseX, mouseY);
            gl.uniform1f(timeLocation, elapsed);
            gl.uniform1f(moveLocation, moveStrength);
            gl.uniform2f(resolutionLocation, canvas.width, canvas.height);
            gl.uniform1f(rippleSizeLocation, rippleSize);
            gl.uniform1f(effectStrengthLocation, effectStrength);
            gl.uniform3f(tintLocation, tint[0], tint[1], tint[2]);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

            moveStrength *= 0.93;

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

if (!customElements.get('wobbly-cursor')) {
    customElements.define('wobbly-cursor', WobblyCursor);
}
