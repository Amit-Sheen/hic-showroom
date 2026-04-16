### Customization

You can customize the cursor's appearance and behavior using data attributes on the `<wobbly-cursor>` element:  

- **`data-tint`**: A comma-separated RGB value (each between 0 and 1) that tints the ripple effect. Default is `0.18, 0.45, 1.0` for a blue tint.  
  
- **`data-size`**: A number that controls the maximum size of the ripple effect in pixels. Default is `240`.  
  
- **`data-strength`**: A number that controls the intensity of the ripple effect. Default is `100`. Higher values create a stronger effect, while lower values create a more subtle effect.  
  
Example usage:

```html
<wobbly-cursor data-tint="0.75, 0.25, 1" data-size="420" data-strength="120">
    <!-- Your content here -->
</wobbly-cursor>
```