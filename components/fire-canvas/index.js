export class FireCanvas extends HTMLElement {
    constructor() {
        super();

        // Runtime refs created during mount.
        this._canvas = null;
        this._ctx = null;
        this._contentWrapper = null;
        this._observer = null;
        this._isMounted = false;
    }

    connectedCallback() {
        // Prevent duplicate setup.
        if (this._isMounted) {
            return;
        }

        // Create canvas early and check for API support.
        this._canvas = document.createElement('canvas');
        this._ctx = this._canvas.getContext('2d', { willReadFrequently: true });
        if (!this._ctx || !this._ctx.drawElementImage) {
            console.warn('fire-canvas: HTML-in-Canvas API not supported in this browser.');
            return;
        }

        // Build runtime structure and replace host with canvas.
        this._replaceHostWithCanvas();

        // Start the HTML-in-Canvas pipeline.
        this._mountPipeline();
        this._isMounted = true;
    }

    disconnectedCallback() {
        // Host disconnects immediately after replacement, so cleanup is handled by canvas lifecycle.
    }

    _replaceHostWithCanvas() {
        // Copy host attributes to canvas.
        for (const attr of Array.from(this.attributes)) {
            this._canvas.setAttribute(attr.name, attr.value);
        }
        this._canvas.setAttribute('layoutsubtree', '');

        // Create content wrapper expected by the pipeline.
        this._contentWrapper = document.createElement('div');

        // Style content wrapper to fill the canvas.
        this._contentWrapper.style.width = '100%';
        this._contentWrapper.style.height = '100%';

        // Move original children into the content wrapper.
        while (this.firstChild) {
            this._contentWrapper.appendChild(this.firstChild);
        }

        // Append content wrapper to canvas.
        this._canvas.appendChild(this._contentWrapper);

        // Replace custom element with the concrete canvas element.
        this.replaceWith(this._canvas);
    }

    _mountPipeline() {

        //get values from attributes
        this._speed = parseFloat(this._canvas.getAttribute('data-speed')) || 10;
        this._strength = parseFloat(this._canvas.getAttribute('data-strength')) || 10;

        this._firstPaint = false;
        this._buffersSet = false;

        // Paint handler: reset and draw HTML content into the canvas.
        this._canvas.addEventListener('paint', () => {
            this._ctx.reset();
            this._ctx.drawElementImage(this._contentWrapper, 0, 0);

            const inputImgData = this._ctx.getImageData(0, 0, this._canvas.width, this._canvas.height);
            const inputData = inputImgData.data;

            if (!this._firstPaint) {
                this._firstPaint = true;
                this._render();
            }

            if (this._firstPaint && this._buffersSet) {
                for (let x = 1; x < this._canvas.width - 1; x++) {
                    for (let y = 1; y < this._canvas.height - 1; y++) {
                        this._inputBuffer[x][y] = inputData[(y * this._canvas.width + x) * 4 + 3];
                    }
                }
            }
        });

        // Request initial paint.
        this._canvas.requestPaint();

        this._observer = new ResizeObserver(([entry]) => {
            this._canvas.width = entry.devicePixelContentBoxSize[0].inlineSize;
            this._canvas.height = entry.devicePixelContentBoxSize[0].blockSize;

            this._resetBuffers();
        });
        this._observer.observe(this._canvas, { box: 'device-pixel-content-box' });
    }

    _resetBuffers() {
        const coolingPixelSize = 5;

        this._cooling = [];
        this._buffer1 = [];
        this._buffer2 = [];
        this._inputBuffer = [];
        this._offsetY = 0;

        for (let x = 0; x < this._canvas.width; x++) {
            this._buffer1[x] = new Array(this._canvas.height).fill(0);
            this._buffer2[x] = new Array(this._canvas.height).fill(0);
            this._inputBuffer[x] = new Array(this._canvas.height).fill(0);
            this._cooling[x] = [];
        }

        this._imgData = this._ctx.getImageData(0, 0, this._canvas.width, this._canvas.height);

        for (let x = 0; x < this._canvas.width; x += coolingPixelSize) {
            for (let y = 0; y < this._canvas.height; y += coolingPixelSize) {

                const coolingValue = Math.floor((Math.random() * 110) / this._strength);

                for (let i = 0; i < coolingPixelSize; i++) {
                    for (let j = 0; j < coolingPixelSize; j++) {
                        if (x + i < this._canvas.width && y + j < this._canvas.height) {
                            this._cooling[x + i][y + j] = coolingValue;
                        }
                    }
                }
            }
        }

        this._buffersSet = true;
    }

    _render() {
        if (this._firstPaint && this._buffersSet) {

            for (let x = 1; x < this._canvas.width - 1; x++) {
                for (let y = 1; y < this._canvas.height - 1; y++) {

                    if (this._inputBuffer[x][y] && this._inputBuffer[x][y] > 0) {
                        this._buffer2[x][y - 1] = this._inputBuffer[x][y];
                    } else if (this._buffer1[x]) {
                        const n1 = this._buffer1[x + 1][y] || 0;
                        const n2 = this._buffer1[x - 1][y] || 0;
                        const n3 = this._buffer1[x][y + 1] || 0;
                        const n4 = this._buffer1[x][y - 1] || 0;
                        const coolingValue = this._cooling[x][Math.round(y + this._offsetY) % this._canvas.height] || 0;

                        if (this._buffer2[x]) {
                            this._buffer2[x][y - 1] = ((n1 + n2 + n3 + n4) / 4) - coolingValue;
                        }
                    }
                    this._imgData.data[(y * this._canvas.width + x) * 4 + 0] = Math.min(255, (255 - this._buffer2[x][y - 1]) * 8);
                    this._imgData.data[(y * this._canvas.width + x) * 4 + 1] = Math.max(0, 164 - this._buffer2[x][y - 1]);
                    this._imgData.data[(y * this._canvas.width + x) * 4 + 2] = Math.max(0, this._buffer2[x][y - 1] - 128);
                    this._imgData.data[(y * this._canvas.width + x) * 4 + 3] = this._buffer2[x][y - 1];
                }
            }

            this._ctx.putImageData(this._imgData, 0, 0);
            this._buffer1 = this._buffer2;

            this._offsetY += this._speed / 25;
            this._ctx.drawElementImage(this._contentWrapper, 0, 0);
        }

        if (this._canvas.isConnected) {
            requestAnimationFrame(() => this._render());
        }
    }
}

// Define the custom element if not already defined.
if (!customElements.get('fire-canvas')) {
    customElements.define('fire-canvas', FireCanvas);
}
