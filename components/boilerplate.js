export class HtmlInCanvasBoilerplate extends HTMLElement {
    constructor() {
        super();

        // Runtime refs created during mount.
        this._canvas = null;
        this._ctx = null;
        this._observer = null;
        this._contentWrapper = null;
        this._isMounted = false;
    }

    connectedCallback() {
        // Prevent duplicate setup.
        if (this._isMounted) {
            return;
        }

        // Create canvas and 2D context.
        this._canvas = document.createElement('canvas');
        this._ctx = this._canvas.getContext('2d');

        // Verify HTML-in-Canvas API support.
        if (!this._ctx || !this._ctx.drawElementImage) {
            console.warn('html-in-canvas-boilerplate: HTML-in-Canvas API not supported in this browser.');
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

        // Copy host attributes.
        for (const attr of Array.from(this.attributes)) {
            this._canvas.setAttribute(attr.name, attr.value);
        }

        // Mark canvas as a layout subtree root (mandatory for HTML-in-Canvas).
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

        // Paint handler: reset and draw HTML content into the canvas.
        this._canvas.addEventListener('paint', () => {
            this._ctx.reset();
            this._ctx.drawElementImage(this._contentWrapper, 0, 0);
        });

        // Request initial paint.
        this._canvas.requestPaint();

        // Keep canvas backing size in sync with layout size.
        this._observer = new ResizeObserver(([entry]) => {
            this._canvas.width = entry.devicePixelContentBoxSize[0].inlineSize;
            this._canvas.height = entry.devicePixelContentBoxSize[0].blockSize;
        });
        this._observer.observe(this._canvas, { box: 'device-pixel-content-box' });
    }
}

// Define the custom element if not already defined.
if (!customElements.get('html-in-canvas-boilerplate')) {
    customElements.define('html-in-canvas-boilerplate', HtmlInCanvasBoilerplate);
}
