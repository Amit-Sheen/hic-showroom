/**
 * hic-check.js — Detects HTML-in-Canvas API support.
 * Redirects to the unsupported browser page if the API is unavailable.
 *
 * Detection based on the WICG HTML-in-Canvas proposal:
 * https://github.com/WICG/html-in-canvas
 *
 * Key API surfaces checked:
 *   - HTMLCanvasElement.prototype.layoutSubtree  (the opt-in attribute)
 *   - CanvasRenderingContext2D.prototype.drawElementImage  (the drawing method)
 */
{
    if (!location.pathname.includes('unsupported')) {
        const isHiCSupported = () => {
            try {
                const hasLayoutSubtree =
                    typeof HTMLCanvasElement !== 'undefined' &&
                    'layoutSubtree' in HTMLCanvasElement.prototype;

                const hasDrawElementImage =
                    typeof CanvasRenderingContext2D !== 'undefined' &&
                    'drawElementImage' in CanvasRenderingContext2D.prototype;

                return hasLayoutSubtree && hasDrawElementImage;
            } catch {
                return false;
            }
        };

        if (!isHiCSupported()) {
            location.replace('unsupported.html');
        }
    }
}
