### Customization

You can customize the gradient by adding data attributes to the component.

- `data-tint-start` — RGB color at the start of the gradient (default: `1.5, 0.5, 0.5`)
- `data-tint-end` — RGB color at the end of the gradient (default: `0.5, 0.5, 1.5`)
- `data-angle` — Gradient angle in degrees (default: `0`)

Example:
```html
<basic-gradient data-tint-start="1, 0.2, 0.8" data-tint-end="0.2, 1, 0.5" data-angle="45">
  ...content
</basic-gradient>
```
