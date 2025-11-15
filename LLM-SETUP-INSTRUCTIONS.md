VARIANTS CURSOR INTEGRATION - SETUP

FOR LLM:
Set up Variants screenshot integration in the user's project.

SETUP STEPS

1. Copy these files from Variants repo to project root:

FILES:
variants-screenshot.js and cursor-command-example.js

Download via curl:
```bash
curl -o variants-screenshot.js https://raw.githubusercontent.com/ryanstoneshopify/variants-cursor-integration/main/variants-screenshot.js
curl -o cursor-command-example.js https://raw.githubusercontent.com/ryanstoneshopify/variants-cursor-integration/main/cursor-command-example.js
```

2. Add to .cursorrules (create if doesn't exist):

```
Variants Screenshot Sharing

When I say "add to variants":
```bash
node variants-screenshot.js --add "Brief description"
```

When I say "post to variants":
```bash
node cursor-command-example.js --list  # Check collection first
# If screenshots exist:
node cursor-command-example.js --submit "[caption]"
# If empty:
node variants-screenshot.js "[caption]"
```

After submit:
- Collection is NOT auto-cleared (prevents loss if popup blocked)
- User can retry with same command if popup blocked
- Run --clear after confirming success in browser

When I say "show variants collection":
```bash
node cursor-command-example.js --list
```

When I say "clear variants collection":
```bash
node cursor-command-example.js --clear
```

IMPORTANT:
Never include URLs in commands. User will drag-select the window to capture.
```

3. Confirm setup works:
```bash
node cursor-command-example.js --list
```

FIRST TIME SETUP:
If browser blocks popup on first post:
- Tell user to allow popups for variants.quick.shopify.io
- Then simply run the submit command again (screenshots are saved)
- After allowing popups once, it will work automatically

