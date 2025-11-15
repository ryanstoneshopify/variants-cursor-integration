# Variants Cursor Integration

Seamless screenshot sharing to Variants from Cursor using natural language commands.

## What This Does

- Share screenshots to variants.quick.shopify.io directly from Cursor
- Use natural commands like "add to variants" and "post to variants"
- Collect multiple screenshots and post them together
- Interactive drag-to-select screenshot mode

## Quick Setup

**For Shopify Employees:**

1. Share `LLM-SETUP-INSTRUCTIONS.md` with your LLM (Claude, Cursor, etc.)
2. Say: "Please follow these instructions to set up Variants integration in my project"
3. The LLM will automatically set everything up
4. Start using commands like "add to variants" and "post to variants"

## Manual Setup

If you prefer to set it up manually:

1. Download the integration files:
```bash
curl -o variants-screenshot.js https://raw.githubusercontent.com/ryanstoneshopify/variants-cursor-integration/main/variants-screenshot.js
curl -o cursor-command-example.js https://raw.githubusercontent.com/ryanstoneshopify/variants-cursor-integration/main/cursor-command-example.js
```

2. Add the rules from `LLM-SETUP-INSTRUCTIONS.md` to your `.cursorrules` file

3. Start using the integration!

## Files

- `variants-screenshot.js` - Screenshot capture and upload script
- `cursor-command-example.js` - Collection management (list, submit, clear)
- `LLM-SETUP-INSTRUCTIONS.md` - Complete setup instructions for LLMs

## Requirements

- Node.js
- macOS (for screenshot functionality)
- Access to variants.quick.shopify.io (Shopify employees only)

## Usage

Once set up, use these natural language commands in Cursor:

- **"add to variants"** - Capture and collect a screenshot
- **"post to variants"** - Upload all collected screenshots
- **"show variants collection"** - List collected screenshots  
- **"clear variants collection"** - Remove all collected screenshots

## About Variants

Variants is an internal Shopify tool for sharing design iterations and gathering feedback. Learn more at [variants.quick.shopify.io](https://variants.quick.shopify.io)

