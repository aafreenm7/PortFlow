# GitHub Profile README Synchronization

PortFlow updates only content strictly inside these HTML comment markers inside your `username/username` repository `README.md`:

```markdown
<!-- PORTFLOW:START -->
<!-- PORTFLOW:END -->
```

## Safety Guarantees

- **Outside Preservation:** Every byte before `<!-- PORTFLOW:START -->` and after `<!-- PORTFLOW:END -->` (including headers, badges, stats, contribution snakes, social links, and original CRLF/LF line endings) stays untouched.
- **Missing Markers:** Synchronization fails safely unless you explicitly approve a one-time marker insertion.
- **Malformed Markers:** Duplicate, unpaired, or reversed markers abort safely with zero writes.
- **Idempotence:** If the generated section matches the existing content byte-for-byte, zero writes or commits occur.
