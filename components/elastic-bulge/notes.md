### Design Credit

This effect is inspired by the excellent article [*Animating Letters with Shaders*](https://tympanus.net/codrops/2025/03/24/animating-letters-with-shaders-interactive-text-effect-with-three-js-glsl/) by **Paola Demichelis** on Codrops, which walks through building a vertex displacement shader with Three.js.

The key difference here is that the content isn't static, it's made of real, dynamic HTML elements rendered live via the HTML-in-Canvas API. Additionally, the shader logic has been significantly simplified - the 3D perspective effect doesn't come from the shader itself anymore, but from a simple CSS `perspective` transform, making it easy to tweak, experiment with, and animate.