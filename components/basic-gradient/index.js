export class BasicGradient extends HTMLElement {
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
            console.warn('basic-gradient: HTML-in-Canvas API not supported in this browser.');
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

        const leftAttr = canvas.getAttribute('data-tint-start');
        const tintLeft = leftAttr ? leftAttr.split(',').map(Number) : [1.5, 0.5, 0.5];
        const rightAttr = canvas.getAttribute('data-tint-end');
        const tintRight = rightAttr ? rightAttr.split(',').map(Number) : [0.5, 0.5, 1.5];
        const angle = (parseFloat(canvas.getAttribute('data-angle')) || 0) * Math.PI / 180;

        // 1. Shaders
        const vsSource = `
            attribute vec2 p; varying vec2 v;
            void main() { v = vec2(p.x, -p.y) * 0.5 + 0.5; gl_Position = vec4(p, 0, 1); }
        `;
        const fsSource = `
            precision mediump float; varying vec2 v; uniform sampler2D u;
            uniform vec3 uTintLeft;
            uniform vec3 uTintRight;
            uniform vec2 uDir;
            void main() { 
                vec4 c = texture2D(u, v);
                float t = dot(v - 0.5, uDir) + 0.5;
                vec3 tint = mix(uTintLeft, uTintRight, t);
                gl_FragColor = vec4(c.rgb * tint * c.a, c.a); 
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

        // 4. Texture
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

        const tintLeftLocation = gl.getUniformLocation(program, 'uTintLeft');
        const tintRightLocation = gl.getUniformLocation(program, 'uTintRight');
        const dirLocation = gl.getUniformLocation(program, 'uDir');

        const contentWrapper = this._contentWrapper;
        function render() {
            gl.texElementImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, contentWrapper);
            gl.uniform3f(tintLeftLocation, tintLeft[0], tintLeft[1], tintLeft[2]);
            gl.uniform3f(tintRightLocation, tintRight[0], tintRight[1], tintRight[2]);
            gl.uniform2f(dirLocation, Math.cos(angle), Math.sin(angle));
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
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

if (!customElements.get('basic-gradient')) {
    customElements.define('basic-gradient', BasicGradient);
}
