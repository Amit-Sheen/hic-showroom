export class ElasticBulge extends HTMLElement {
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
        const gl = this._canvas.getContext('webgl2', { premultipliedAlpha: false });
        if (!gl || !gl.texElementImage2D) {
            console.warn('elastic-bulge: HTML-in-Canvas API not supported in this browser.');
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
        const gl = canvas.getContext('webgl2', { premultipliedAlpha: false });

        const radius = parseFloat(canvas.getAttribute('data-radius')) || 100;
        const strength = parseFloat(canvas.getAttribute('data-strength')) || 1;
        const blur = parseFloat(canvas.getAttribute('data-blur')) || 5;

        // Shaders
        const vsSource = `
            attribute vec2 p; varying vec2 v;
            void main() { v = vec2(p.x, -p.y) * 0.5 + 0.5; gl_Position = vec4(p, 0, 1); }
        `;
        const fsSource = `
            precision mediump float;
            varying vec2 v;
            uniform sampler2D u;
            uniform vec2 uMouse;
            uniform vec2 uResolution;
            uniform float uRadius;
            uniform float uStrength;
            uniform float uBlur;

            void main() {
                vec2 uv = v;
                vec2 fragPx = v * uResolution;
                vec2 mousePx = uMouse * uResolution;
                float dist = length(fragPx - mousePx);

                // Displacement layer (untouched)
                if (dist < uRadius) {
                    float yOffset = fragPx.y - mousePx.y;
                    float position = uRadius - yOffset;
                    float displacement = (1.0 - (dist / uRadius) * (dist / uRadius)) * position * 0.5 * uStrength;
                    uv.y += displacement / uResolution.y;
                }

                vec4 content = texture2D(u, clamp(uv, 0.0, 1.0));

                // Shadow layer: blurred original content alpha
                float shadowAlpha = 0.0;
                if (dist < uRadius * 1.5) {
                    float t = dist / (uRadius * 1.5);
                    float blurPx = (1.0 - t) * uBlur;
                    float texelW = 1.0 / uResolution.x;
                    float texelH = 1.0 / uResolution.y;
                    float sum = 0.0;
                    float weight = 0.0;
                    for (float ox = -3.0; ox <= 3.0; ox += 1.0) {
                        for (float oy = -3.0; oy <= 3.0; oy += 1.0) {
                            vec2 off = vec2(ox * texelW * blurPx, oy * texelH * blurPx);
                            float w = exp(-(ox*ox + oy*oy) / 8.0);
                            sum += texture2D(u, v + off).a * w;
                            weight += w;
                        }
                    }
                    float blurredAlpha = sum / weight;
                    shadowAlpha = blurredAlpha * (1.0 - t);
                }

                // Composite: displaced content over shadow (black)
                float outA = content.a + shadowAlpha * (1.0 - content.a);
                vec3 outRGB = outA > 0.0 ? content.rgb * content.a / outA : vec3(0.0);
                gl_FragColor = vec4(outRGB, outA);
            }
        `;

        // Compile & Link
        const program = gl.createProgram();
        [vsSource, fsSource].forEach((src, i) => {
            const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            gl.attachShader(program, s);
        });
        gl.linkProgram(program);
        gl.useProgram(program);

        // Geometry
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
        const pos = gl.getAttribLocation(program, 'p');
        gl.enableVertexAttribArray(pos);
        gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

        // Texture
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

        const mouseLoc = gl.getUniformLocation(program, 'uMouse');
        const resLoc = gl.getUniformLocation(program, 'uResolution');
        const radiusLoc = gl.getUniformLocation(program, 'uRadius');
        const strengthLoc = gl.getUniformLocation(program, 'uStrength');
        const blurLoc = gl.getUniformLocation(program, 'uBlur');

        let mouseX = -1, mouseY = -1;

        canvas.addEventListener('pointermove', (e) => {
            const r = canvas.getBoundingClientRect();
            mouseX = (e.clientX - r.left) / r.width;
            mouseY = (e.clientY - r.top) / r.height;
            canvas.requestPaint();
        });

        canvas.addEventListener('pointerleave', () => {
            mouseX = -1; mouseY = -1;
            canvas.requestPaint();
        });

        const contentWrapper = this._contentWrapper;
        function render() {
            gl.texElementImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, contentWrapper);
            gl.uniform2f(mouseLoc, mouseX, mouseY);
            gl.uniform2f(resLoc, canvas.width, canvas.height);
            gl.uniform1f(radiusLoc, radius);
            gl.uniform1f(strengthLoc, strength);
            gl.uniform1f(blurLoc, blur);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }

        canvas.addEventListener('paint', () => requestAnimationFrame(render));
        canvas.requestPaint();

        this._observer = new ResizeObserver(([entry]) => {
            canvas.width = entry.devicePixelContentBoxSize[0].inlineSize;
            canvas.height = entry.devicePixelContentBoxSize[0].blockSize;
            gl.viewport(0, 0, canvas.width, canvas.height);
        });
        this._observer.observe(canvas, { box: 'device-pixel-content-box' });
    }
}

if (!customElements.get('elastic-bulge')) {
    customElements.define('elastic-bulge', ElasticBulge);
}
