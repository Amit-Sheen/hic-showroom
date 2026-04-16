### Customization

You can customize the fire effect by modifying the `data-speed` and `data-strength` attributes on the `<fire-canvas>` element.

- `data-speed` controls how quickly the fire animates. Default is `10`. Higher values will make the fire move faster.
- `data-strength` controls the intensity of the fire. Default is `10`. Higher values will create a more intense fire effect.

```
<fire-canvas data-speed="12" data-strength="8">
    <!-- Your content here -->
</fire-canvas>
```

### Performance
The fire effect is optimized for performance, but keep in mind that it may still consume more resources than a shader based effect. If you notice any performance issues, try reducing the canvas size.