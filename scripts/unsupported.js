/**
 * unsupported.js — Shows browser info on the unsupported page.
 */
{
    const info = document.getElementById('browser-info');
    if (info) {
        info.textContent = `Detected: ${navigator.userAgent.split(') ').pop()}`;
    }
}
