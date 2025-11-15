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

When I say "enable popups" (FIRST TIME ONLY):
```bash
open https://variants.quick.shopify.io
```
Then tell user: "I've opened Variants in your browser. Please click the popup blocker icon in your browser's address bar and select 'Always allow popups from variants.quick.shopify.io'. Once done, you can post to variants!"

IMPORTANT:
Never include URLs in commands. User will drag-select the window to capture.
```

3. Confirm setup works:
```bash
node cursor-command-example.js --list
```

FIRST TIME WORKFLOW:
After user adds their first variant, before posting:
1. Tell user: "Before we can post, we need to enable popups. Say 'enable popups'"
2. Wait for user to say "enable popups"
3. Run the enable popups command above
4. After user confirms popups are enabled, they can say "post to variants"
5. From then on, posting works automatically without the enable step

